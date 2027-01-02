import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readJson, writeJson } from './utils/io.js';
import { fetchJson } from './utils/fetch.js';
import { getVersion } from './utils/getVersion.js';
import { parseSkills } from './utils/parsers/zzzCharacter.js';

const gameId = 'zenless-zone-zero';
const gameUrl = 'zzz';
const dataType = 'character';

function toCamelCase(str) {
  return str
    .trim()
    .toLowerCase()
    .replace(/[^a-zA-Z0-9]+(.)/g, (_, chr) => chr.toUpperCase());
}

async function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const file = path.join(root, 'src/data', gameId, `${dataType}.json`);
  const data = await readJson(file);

  const version = await getVersion(gameUrl);
  const base = `https://static.nanoka.cc/${gameUrl}/${version}/en/${dataType}/`;

  for (const idStr in data) {
    const charData = data[idStr];
    const { disabled, name, version, id, quality, element, type, ...rest } = charData;

    const scraped = await fetchJson(`${base}${id}.json`);

    data[idStr] = {
      ...(disabled && { disabled }),
      name,
      version,
      id,
      quality,
      element,
      type,
      faction: toCamelCase(Object.values(scraped.camp)[0]),
      ...rest,
    };
  }

  await writeJson(file, data);
}

await main();
