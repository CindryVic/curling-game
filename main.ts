// House & Hammer — entrypoint. Serves the game; no dependencies.
//   node main.ts          -> http://localhost:4173
//   node main.ts --check  -> headless self-test of the physics core, then exit
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.ts': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

if (process.argv.includes('--check')) {
  const sim = await import('./sim.js');
  const drawPower = sim.powerForDistance(sim.SHEET.teeX - sim.SHEET.hackX);
  const draw = sim.simulateShot([], { team: 0, angle: 0, power: drawPower, spin: 0 });
  const d = sim.distToButton(draw.shooter);
  if (draw.shooter.removed || d > 6) {
    console.error(`FAIL draw-to-button: rest ${d.toFixed(1)}px from button`);
    process.exit(1);
  }
  const target = sim.makeStone(1, sim.SHEET.teeX, sim.SHEET.teeY);
  const takeout = sim.simulateShot([target], { team: 0, angle: 0, power: 520, spin: 0 });
  if (!takeout.stones[0].removed) {
    console.error('FAIL takeout: target stone survived');
    process.exit(1);
  }
  console.log(`OK physics self-test: dead-handle draw rests ${d.toFixed(1)}px from the button; peel-weight takeout removes shot rock.`);
  process.exit(0);
}

const port = Number(process.env.PORT || 4173);
createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    const path = url.pathname === '/' ? '/index.html' : url.pathname;
    const file = normalize(join(root, path));
    if (!file.startsWith(root)) throw new Error('outside root');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found');
  }
}).listen(port, () => {
  console.log(`House & Hammer on http://localhost:${port} — good curling 🥌`);
});
