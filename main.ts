// Granite & Broom hand-in: copy game/ + screenshots/ to the output directory
// and write dossier.json with the kit's buildDossier, byte for byte.
import { cpSync, mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function copyTreeIntoOutput(name: string): void {
  const from = join(repoRoot, name);
  const to = join(outputDir, name);
  if (existsSync(to)) rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyTreeIntoOutput('game');
copyTreeIntoOutput('screenshots');
const dossier = buildDossier(outputDir, { text_max_bytes: 163840 });
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(`Granite & Broom: game + screenshots copied, dossier ${dossier.length} bytes -> ${outputDir}`);
