/** A small WebGL2 renderer for one object. No scene graph, no dependencies. */
import { LANES, SAMPLES, lanePoint, ribbonPath, type SurfacePoint } from './path';
import { packRig, type Rig, type RigUniforms } from './rigs';
import { BLUR_FRAG, METAL_VERT, QUAD_VERT, SHADOW_FRAG, SHADOW_VERT, WALL_FRAG, metalFrag } from './shaders';

export interface Pose {
  /** rotation about the vertical axis, radians */
  angle: number;
  /** extra rotation per unit of height, radians */
  twist: number;
  tilt: number;
  /** centre of the object on the canvas, CSS px */
  x: number;
  y: number;
  /** CSS px per object unit at the object's own depth */
  size: number;
  /** object offset in the room before projection. Leaves the lens centred, so perspective changes. */
  offset?: readonly [number, number, number];
  /** share of the length that exists, 0 to 1 */
  grow?: number;
  /** distance between lanes, 0 (one line) to 1 */
  spread?: number;
  radius?: number;
  /** how far along the tubes the material has got: below 0 nothing is finished, above 1 all of it */
  finish?: number;
  /** colour of the unfinished surface, linear */
  tint?: readonly [number, number, number];
  shadow?: number;
  /** distance of the camera in object units. Closer means stronger perspective */
  distance?: number;
  /** another surface to the right of x (CSS px), with its own shadow colour */
  split?: { x: number; shadow: Rig['shadow'] };
}

const DISTANCE = 17;
const CAP = 5;

type Program = { id: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };

/** Drivers that draw on the processor. They manage a few frames per second, so the stills are better. */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|basic render|software/i;

/** The browser checks run on machines without a graphics card. They set this to see the live scenes anyway. */
export const insisted = () => 'buildfluxInsist' in globalThis;

export class RibbonRenderer {
  private gl: WebGL2RenderingContext;
  private metal: Program;
  private cast: Program;
  private blur: Program;
  private wall: Program;
  private vao: WebGLVertexArrayObject;
  private empty: WebGLVertexArrayObject;
  private count = 0;
  private path: WebGLTexture;
  private targets: { fbo: WebGLFramebuffer; tex: WebGLTexture }[] = [];
  private buffers: WebGLBuffer[] = [];
  private w = 1;
  private h = 1;
  private dpr = 1;
  private sw = 1;
  private sh = 1;
  private packed: RigUniforms | undefined;
  private rig: Rig | null = null;
  private built = false;
  lost = false;
  readonly canvas: HTMLCanvasElement;

  /** Puts its own canvas into `host` and takes it out again: a released context cannot be reused. */
  constructor(host: HTMLElement, quality: 'high' | 'light' = 'high') {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: !insisted(),
    });
    if (!gl) throw new Error('WebGL2 is not available');
    let driver = String(gl.getParameter(gl.RENDERER));
    if (/^webkit/i.test(driver)) driver = String(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER));
    if (SOFTWARE.test(driver) && !insisted()) {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      throw new Error(`No graphics card: ${driver}`);
    }
    this.gl = gl;
    this.metal = this.program(METAL_VERT, metalFrag(quality === 'high' ? 4 : 3));
    this.cast = this.program(SHADOW_VERT, SHADOW_FRAG);
    this.blur = this.program(QUAD_VERT, BLUR_FRAG);
    this.wall = this.program(QUAD_VERT, WALL_FRAG);
    this.vao = this.tube(quality === 'high' ? 300 : 200, quality === 'high' ? 24 : 16);
    this.empty = gl.createVertexArray()!;

    this.path = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.path);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, SAMPLES, 2, 0, gl.RGBA, gl.FLOAT, ribbonPath().texture);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.NEAREST],
      [gl.TEXTURE_MAG_FILTER, gl.NEAREST],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ] as const)
      gl.texParameteri(gl.TEXTURE_2D, k, v);

    canvas.addEventListener('webglcontextlost', this.onLost);
    host.append(canvas);
  }

  private onLost = (e: Event) => {
    e.preventDefault();
    this.lost = true;
  };

  private program(vs: string, fs: string): Program {
    const gl = this.gl;
    const id = gl.createProgram()!;
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(id, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(id);
    return { id, u: {} };
  }

  private get programs() {
    return [this.metal, this.cast, this.blur, this.wall];
  }

  /**
   * Resolves when the shaders are compiled, which takes a second with some graphics drivers. The
   * browser does it beside the page, as long as nobody asks for the result before it is there.
   */
  async ready(): Promise<this> {
    const gl = this.gl;
    const ext = gl.getExtension('KHR_parallel_shader_compile');
    if (ext) while (!this.lost && this.programs.some((p) => !gl.getProgramParameter(p.id, ext.COMPLETION_STATUS_KHR))) await new Promise((r) => setTimeout(r, 16));
    this.build();
    return this;
  }

  /** Checks the finished programs and looks up their uniforms. Waits for the compiler if it has to. */
  private build() {
    if (this.built || this.lost) return;
    const gl = this.gl;
    for (const { id, u } of this.programs) {
      if (!gl.getProgramParameter(id, gl.LINK_STATUS) && !gl.isContextLost()) {
        const logs = gl.getAttachedShaders(id)?.map((s) => gl.getShaderInfoLog(s)).join('\n');
        throw new Error(`Shader failed: ${logs || gl.getProgramInfoLog(id)}`);
      }
      const n = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS) as number;
      for (let i = 0; i < n; i++) {
        const name = gl.getActiveUniform(id, i)!.name.replace(/\[0\]$/, '');
        u[name] = gl.getUniformLocation(id, name);
      }
    }
    this.built = true;
  }

  /** One tube with rounded, closed ends. All seven lanes are instances of it. */
  private tube(length: number, segments: number): WebGLVertexArrayObject {
    const gl = this.gl;
    const lip = 0.34;
    const rows: number[][] = [];
    rows.push([0, -lip, 0, -Math.PI / 2], [0, -lip, 1 - lip, -Math.PI / 2]);
    for (let k = CAP - 1; k > 0; k--) {
      const a = ((k / CAP) * Math.PI) / 2;
      rows.push([0, -lip * Math.sin(a), 1 - lip + lip * Math.cos(a), -a]);
    }
    for (let i = 0; i < length; i++) rows.push([i / (length - 1), 0, 1, 0]);
    for (let k = 1; k < CAP; k++) {
      const a = ((k / CAP) * Math.PI) / 2;
      rows.push([1, lip * Math.sin(a), 1 - lip + lip * Math.cos(a), a]);
    }
    rows.push([1, lip, 1 - lip, Math.PI / 2], [1, lip, 0, Math.PI / 2]);

    const W = segments + 1;
    const data = new Float32Array(rows.length * W * 5);
    rows.forEach((row, i) => {
      for (let s = 0; s < W; s++) data.set([...row, (s / segments) * Math.PI * 2], (i * W + s) * 5);
    });
    const index = new Uint16Array((rows.length - 1) * segments * 6);
    let n = 0;
    for (let i = 0; i < rows.length - 1; i++)
      for (let s = 0; s < segments; s++) {
        const a = i * W + s;
        index.set([a, a + 1, a + W, a + 1, a + W + 1, a + W], n);
        n += 6;
      }
    this.count = n;

    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const vb = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16);
    const ib = gl.createBuffer()!;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    this.buffers.push(vb, ib);
    return vao;
  }

  resize(width: number, height: number, dpr: number) {
    if (width === this.w && height === this.h && dpr === this.dpr) return;
    this.w = width;
    this.h = height;
    this.dpr = dpr;
    this.canvas.width = Math.max(1, Math.round(width * dpr));
    this.canvas.height = Math.max(1, Math.round(height * dpr));
    const gl = this.gl;
    this.targets.forEach((t) => {
      gl.deleteFramebuffer(t.fbo);
      gl.deleteTexture(t.tex);
    });
    // the shadow is soft: a third of the CSS size is enough
    this.sw = Math.max(1, Math.round(width / 2.5));
    this.sh = Math.max(1, Math.round(height / 2.5));
    this.targets = [0, 1].map(() => {
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, this.sw, this.sh, 0, gl.RED, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const fbo = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      return { fbo, tex };
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  private shape(p: Program, pose: Pose, k: number) {
    const gl = this.gl;
    gl.uniform1i(p.u.uPath!, 0);
    gl.uniform1f(p.u.uGrow!, pose.grow ?? 1);
    gl.uniform1f(p.u.uSpread!, pose.spread ?? 1);
    gl.uniform1f(p.u.uRadius!, pose.radius ?? 1);
    gl.uniform1f(p.u.uAngle!, pose.angle);
    gl.uniform1f(p.u.uTwist!, pose.twist);
    gl.uniform1f(p.u.uTilt!, pose.tilt);
    gl.uniform1f(p.u.uScale!, 1);
    gl.uniform3fv(p.u.uOffset!, pose.offset ?? [0, 0, 0]);
    const away = pose.distance ?? DISTANCE;
    gl.uniform4f(p.u.uCam!, away, away * pose.size * k, pose.x * k, pose.y * k);
    gl.uniform2f(p.u.uRes!, this.w * k, this.h * k);
  }

  render(pose: Pose, rig: Rig) {
    this.build();
    if (this.lost) return;
    const gl = this.gl;
    if (rig !== this.rig) {
      this.packed = packRig(rig, this.packed);
      this.rig = rig;
    }
    const strength = rig.shadow.alpha * (pose.shadow ?? 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);

    if (strength > 0.002) {
      const k = this.sw / this.w;
      gl.viewport(0, 0, this.sw, this.sh);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.targets[0]!.fbo);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(this.cast.id);
      gl.bindTexture(gl.TEXTURE_2D, this.path);
      this.shape(this.cast, pose, k);
      gl.uniform3fv(this.cast.u.uKey!, rig.key as unknown as number[]);
      gl.uniform1f(this.cast.u.uWall!, rig.wall);
      gl.bindVertexArray(this.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0, LANES);
      gl.bindVertexArray(this.empty);
      gl.useProgram(this.blur.id);
      const px = (rig.shadow.blur * pose.size * 0.055 * k) / 1;
      // two rounds: wide taps first, then fill in between them
      for (const round of [1, 0.45]) {
        for (const [from, to, x, y] of [
          [0, 1, 1, 0],
          [1, 0, 0, 1],
        ] as const) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, this.targets[to]!.fbo);
          gl.bindTexture(gl.TEXTURE_2D, this.targets[from]!.tex);
          gl.uniform2f(this.blur.u.uStep!, (x * px * round) / this.sw, (y * px * round) / this.sh);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
      }
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    if (strength > 0.002) {
      gl.useProgram(this.wall.id);
      gl.bindVertexArray(this.empty);
      gl.bindTexture(gl.TEXTURE_2D, this.targets[0]!.tex);
      const c = rig.shadow.color;
      gl.uniform4f(this.wall.u.uTint!, c[0], c[1], c[2], strength);
      const b = pose.split?.shadow ?? rig.shadow;
      gl.uniform4f(this.wall.u.uTintB!, b.color[0], b.color[1], b.color[2], b.alpha * (pose.shadow ?? 1));
      gl.uniform1f(this.wall.u.uSplit!, pose.split ? pose.split.x / this.w : 2);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.useProgram(this.metal.id);
    gl.bindTexture(gl.TEXTURE_2D, this.path);
    this.shape(this.metal, pose, this.dpr);
    const u = this.metal.u;
    const r = this.packed!;
    gl.uniform1f(u.uWarm!, rig.warm);
    gl.uniform1f(u.uFinish!, pose.finish ?? 2);
    gl.uniform1f(u.uExposure!, rig.exposure);
    gl.uniform3fv(u.uWorld!, rig.world as unknown as number[]);
    const kl = Math.hypot(...rig.key);
    gl.uniform3f(u.uKeyDir!, rig.key[0] / kl, rig.key[1] / kl, rig.key[2] / kl);
    gl.uniform3fv(u.uClayTint!, pose.tint ?? [0.86, 0.845, 0.82]);
    gl.uniform3fv(u.uCardC!, r.c);
    gl.uniform3fv(u.uCardX!, r.x);
    gl.uniform3fv(u.uCardY!, r.y);
    gl.uniform2fv(u.uCardH!, r.h);
    gl.uniform3fv(u.uCardL!, r.l);
    gl.bindVertexArray(this.vao);
    gl.drawElementsInstanced(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0, LANES);
    gl.bindVertexArray(null);
  }

  dispose() {
    const gl = this.gl;
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    this.buffers.forEach((b) => gl.deleteBuffer(b));
    this.targets.forEach((t) => {
      gl.deleteFramebuffer(t.fbo);
      gl.deleteTexture(t.tex);
    });
    gl.deleteTexture(this.path);
    gl.deleteVertexArray(this.vao);
    gl.deleteVertexArray(this.empty);
    this.programs.forEach((p) => gl.deleteProgram(p.id));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    this.canvas.remove();
    this.lost = true;
  }
}

/** Where a point on the metal is on the canvas, in CSS px, and which way it faces (z towards the viewer). */
export function projectPoint(point: SurfacePoint, pose: Pose): { x: number; y: number; z: number } {
  const p = lanePoint(point);
  const t = pose.angle + pose.twist * p[1];
  const x = p[0] * Math.cos(t) + p[2] * Math.sin(t);
  const z = -p[0] * Math.sin(t) + p[2] * Math.cos(t);
  const y2 = p[1] * Math.cos(pose.tilt) - z * Math.sin(pose.tilt);
  const z2 = p[1] * Math.sin(pose.tilt) + z * Math.cos(pose.tilt);
  const o = pose.offset ?? [0, 0, 0];
  const away = pose.distance ?? DISTANCE;
  const k = (away * pose.size) / (away - (z2 + o[2]));
  return { x: pose.x + (x + o[0]) * k, y: pose.y - (y2 + o[1]) * k, z: z2 };
}
