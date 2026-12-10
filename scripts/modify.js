import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readJson, writeJson } from './utils/io.js';
import { fetchJson } from './utils/fetch.js';
import { getVersion } from './utils/getVersion.js';

const gameId = 'wuthering-waves';
const gameUrl = 'ww';
const dataType = 'character';

const categories = [
  {
    key: 1,
    category: 'normalAttack',
  },
  {
    key: 2,
    category: 'resonanceSkill',
  },
  {
    key: 3,
    category: 'resonanceLiberation',
  },
  {
    key: 7,
    category: 'forteCircuit',
  },
  {
    key: 6,
    category: 'introSkill',
  },
];

function createDamageDataLookup(damage) {
  const lookup = {};

  for (const { rate_lv, energy } of Object.values(damage)) {
    const termKey = String(rate_lv[0] / 10000);

    lookup[termKey] = {
      energy: energy / 100,
    };
  }

  return lookup;
}

function editSkills(name, skills, scraped) {
  for (const { key, category } of categories) {
    const { actions } = skills[category];

    const { damage } = scraped.skill_trees[key].skill;
    const damageDataLookup = createDamageDataLookup(damage);

    for (let j = 0; j < actions.length; j++) {
      const action = actions[j];

      if (!action.damage) continue;
      const { multipliers } = action.damage;

      if (!multipliers) continue;
      if (!Array.isArray(multipliers[0].mv)) continue;

      let energySum = 0;
      for (const { mv, times = 1 } of multipliers) {
        const { energy = 0 } = damageDataLookup[String(mv[0])] ?? {};
        energySum += energy * times;
      }

      if (!energySum) continue;

      const { restoreEnergy, ...rest } = action;
      if (restoreEnergy) console.log(`${name} action restoreEnergy dispute, category:${category}, action:${action.name}`);

      actions[j] = {
        name: action.name,
        type: action.type,
        restoreEnergy: {
          mv: energySum,
          ...restoreEnergy,
        },
        ...rest,
      };
    }
  }
}

async function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const file = path.join(root, 'src/data', gameId, `${dataType}.json`);
  const data = await readJson(file);

  const version = await getVersion(gameUrl);
  const base = `https://static.nanoka.cc/${gameUrl}/${version}/en/${dataType}/`;

  for (const charData of Object.values(data)) {
    const { id, name } = charData;
    console.log(`Modifying ${name}`);

    const scraped = await fetchJson(`${base}${id}.json`);
    editSkills(name, charData.skills, scraped);
  }

  await writeJson(file, data);
}

await main();
