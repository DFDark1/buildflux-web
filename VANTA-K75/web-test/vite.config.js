import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FOLDER = join(import.meta.dirname, 'model', 'pictures');

// During development the page can store a picture of its canvas, for comparison with Blender.
const pictures = {
  name: 'save-pictures',
  configureServer(server) {
    server.middlewares.use('/__save', (req, res) => {
      const q = new URL(req.url, 'http://x').searchParams;
      const name = q.get('name').replace(/[^\w.-]/g, '') + (q.get('type') === 'jpg' ? '.jpg' : '.png');
      const parts = [];
      req.on('data', (d) => parts.push(d));
      req.on('end', () => { mkdirSync(FOLDER, { recursive: true }); writeFileSync(join(FOLDER, name), Buffer.concat(parts)); res.end('ok'); });
    });
  },
};

export default { base: './', plugins: [pictures], build: { target: 'es2022', assetsInlineLimit: 0 } };
