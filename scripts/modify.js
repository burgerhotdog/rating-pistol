import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readJson, writeJson } from './utils/io.js';
import { fetchJson } from './utils/fetch.js';
import { getVersion } from './utils/getVersion.js';
import { parseSkills } from './utils/parsers/zzzCharacter.js';

const gameId = 'zenless-zone-zero';
const gameUrl = 'zzz';
const dataType = 'character';

async function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const file = path.join(root, 'src/data', gameId, `${dataType}.json`);
  const data = await readJson(file);

  const version = await getVersion(gameUrl);
  const base = `https://static.nanoka.cc/${gameUrl}/${version}/en/${dataType}/`;

  for (const charData of Object.values(data)) {
    const { id, name } = charData;

    const scraped = await fetchJson(`${base}${id}.json`);
    const skills = parseSkills(scraped);
    charData.skills = skills;
  }

  await writeJson(file, data);
}

await main();
