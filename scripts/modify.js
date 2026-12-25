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
    key: 7,
    category: 'forteCircuit',
  },
  {
    key: 3,
    category: 'resonanceLiberation',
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

    if (lookup[termKey]) continue;

    lookup[termKey] = {
      concerto: element_power / 100,
      energy: energy / 100,
      offTuneBuildup: weakness_lvl / 10000,
    };
  }

  return lookup;
}

function editSkills(name, skills, scraped) {
  for (const { key, category } of categories) {
    const { actions } = skills[category];

    const { damage } = scraped.skill_trees[key].skill;
    const damageDataLookup = createDamageDataLookup(damage);

    for (let i = 0; i < actions.length; i++) {
      const action = actions[i];

      let concertoSum = 0;
      let energySum = 0;
      let offTuneBuildupSum = 0;
      for (const { mv, times = 1 } of action.damage?.multipliers ?? []) {
        if (!mv || typeof mv === 'number') continue; 
        const { concerto = 0, energy = 0, offTuneBuildup = 0 } = damageDataLookup[String(mv[0])] ?? {};
        concertoSum += concerto * times;
        energySum += energy * times;
        offTuneBuildupSum += offTuneBuildup * times;
      }

      const roundedConcerto = Math.round(concertoSum * 100) / 100;
      if (roundedConcerto !== (action.concerto ?? 0))
        console.log(`Concerto: ${name} ${category} ${i}: ${roundedConcerto} vs ${action.concerto}`);

      const roundedEnergy = Math.round(energySum * 100) / 100;
      if (roundedEnergy !== (action.restoreEnergy?.mv ?? 0))
        console.log(`Energy: ${name} ${category} ${i}: ${roundedEnergy} vs ${action.restoreEnergy?.mv}`);

      const roundedBuildup = Math.round(offTuneBuildupSum * 10000) / 10000;
      if (roundedBuildup !== (action.damage?.offTuneBuildup ?? 0))
        console.log(`OffTuneBuildup: ${name} ${category} ${i}: ${roundedBuildup} vs ${action.damage?.offTuneBuildup}`);
    }
  }

  console.log();
}

async function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const file = path.join(root, 'src/data', gameId, `${dataType}.json`);
  const data = await readJson(file);

  const version = await getVersion(gameUrl);
  const base = `https://static.nanoka.cc/${gameUrl}/${version}/en/${dataType}/`;

  for (const charData of Object.values(data)) {
    const { id, name } = charData;

    const scraped = await fetchJson(`${base}${id}.json`);
    editSkills(name, charData.skills, scraped);
  }

  // await writeJson(file, data);
}

await main();
