// Recopie le package de skills (.agents/skills) dans .claude/skills pour Claude Code.
import { cpSync, existsSync, rmSync } from 'node:fs';

const source = '.agents/skills';
const cible = '.claude/skills';
if (!existsSync(source)) {
  console.error(`Introuvable : ${source}`);
  process.exit(1);
}
rmSync(cible, { recursive: true, force: true });
cpSync(source, cible, { recursive: true });
console.log(`Skills recopiées : ${source} → ${cible}`);
