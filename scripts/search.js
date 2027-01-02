import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readJson } from './utils/io.js';

function toArr(value) {
  if (value == undefined) return [];
  if (Array.isArray(value)) return value;
  return [value];
}

const gameId = 'zenless-zone-zero';
const dataType = 'character';

function isMatch(action) {
  const multipliers = action.daze?.multipliers ?? [];
  if (multipliers.length > 1 || multipliers[0]?.hits > 1) return true;
}

async function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const file = path.join(root, 'src/data', gameId, `${dataType}.json`);
  const data = await readJson(file);

  for (const { name, skills } of Object.values(data)) {
    for (const { name: skillName, actions } of Object.values(skills)) {
      for (const action of actions) {
        if (isMatch(action)) {
          console.log(`${name} ${skillName}`);
        }
      }
    }
  }
}

await main();
