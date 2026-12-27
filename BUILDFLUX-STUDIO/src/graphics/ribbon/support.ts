/**
 * Can this device draw the live scenes at a decent speed? Drivers that draw on the processor manage
 * a few frames per second, so rendered stills are the better version there.
 *
 * Also stringified into the page (sections/home/title/prelude.ts), so it refers to nothing around it.
 * `buildfluxInsist` is set by the browser checks, which run on machines without a graphics card: true
 * for the live scenes as they are, 'draft' for quick ones.
 */
export function hasGraphics(): boolean {
  if ('buildfluxInsist' in globalThis) return true;
  const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  if (!gl) return false;
  let driver = String(gl.getParameter(gl.RENDERER));
  if (/^webkit/i.test(driver)) {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) driver = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
  }
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return !/swiftshader|llvmpipe|softpipe|basic render|software/i.test(driver);
}

let known: boolean | undefined;
/** The same, asked once per visit. */
export const graphics = () => (known ??= document.documentElement.dataset.webgl !== 'off' && hasGraphics());
