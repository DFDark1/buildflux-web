// Compresses the raw model for the browser: model/k75-raw.glb -> public/k75.glb
// The cut sample is reduced further; everything else was built light on purpose.
import { statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, simplifyPrimitive } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read('model/k75-raw.glb');
for (const mesh of doc.getRoot().listMeshes()) {
  if (mesh.getName() !== 'sample') continue;
  for (const p of mesh.listPrimitives()) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: 0.4, error: 0.0012, lockBorder: true });
}
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 16, quantizeNormal: 10, quantizeColor: 8 }));
await io.write('public/k75.glb', doc);
for (const mesh of doc.getRoot().listMeshes()) {
  for (const p of mesh.listPrimitives()) console.log(mesh.getName().padEnd(9), String(p.getIndices().getCount() / 3).padStart(6), 'triangles', String(p.getAttribute('POSITION').getCount()).padStart(6), 'vertices', p.listSemantics().join(' '));
}
const kb = (f) => (statSync(f).size / 1000).toFixed(0) + ' KB';
console.log('raw', kb('model/k75-raw.glb'), '-> packed', kb('public/k75.glb'), '-> gzip', (gzipSync(readFileSync('public/k75.glb')).length / 1000).toFixed(0) + ' KB');
