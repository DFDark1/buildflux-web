// Stores the lookup tables for area lamps (Heitz et al., from Three.js) as 48 KB of half floats
// instead of 315 KB of JavaScript: public/ltc.bin
import { writeFileSync } from 'node:fs';
import { RectAreaLightTexturesLib } from 'three/addons/lights/RectAreaLightTexturesLib.js';

RectAreaLightTexturesLib.init();
const a = RectAreaLightTexturesLib.LTC_HALF_1.image.data;
const b = RectAreaLightTexturesLib.LTC_HALF_2.image.data;
const out = new Uint16Array(64 * 64 * 6);
out.set(a, 0);
for (let i = 0; i < 64 * 64; i++) { out[a.length + 2 * i] = b[4 * i]; out[a.length + 2 * i + 1] = b[4 * i + 1]; }
writeFileSync('public/ltc.bin', new Uint8Array(out.buffer));
console.log('ltc.bin', out.byteLength, 'bytes');
