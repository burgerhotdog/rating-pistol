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

  for (const { rate_lv, element_power = 0, energy = 0, weakness_lvl = 0 } of Object.values(damage)) {
    const termKey = String(rate_lv[0] / 10000);
    const existing = lookup[termKey];

    lookup[termKey] = {
      concerto: element_power
        ? element_power / 100
        : existing?.concerto ?? 0,
      energy: energy
        ? energy / 100
        : existing?.energy ?? 0,
      offTuneBuildup: weakness_lvl
        ? weakness_lvl / 10000
        : existing?.offTuneBuildup ?? 0,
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

      let concertoSum = 0;
      let energySum = 0;
      let offTuneBuildupSum = 0;
      for (const { mv, times = 1 } of multipliers) {
        const { concerto = 0, energy = 0, offTuneBuildup = 0 } = damageDataLookup[String(mv[0])] ?? {};
        concertoSum += concerto * times;
        energySum += energy * times;
        offTuneBuildupSum += offTuneBuildup * times;
      }

      const { restoreEnergy, concerto, ...rest } = action;

      actions[j] = {
        name: action.name,
        type: action.type,
        ...(concertoSum && { concerto: Math.round(concertoSum * 100) / 100 }),
        ...((restoreEnergy || energySum) && {
          restoreEnergy: {
            ...restoreEnergy,
            mv: Math.round(energySum * 100) / 100,
          },
        }),
        ...rest,
      };

      const { type, offTuneBuildup, ...restDamage } = actions[j].damage;

      actions[j].damage = {
        ...(type && { type }),
        ...(offTuneBuildupSum && { offTuneBuildup: Math.round(offTuneBuildupSum * 10000) / 10000 }),
        ...restDamage,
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
