import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readJson, writeJson } from './utils/io.js';
import { fetchJson } from './utils/fetch.js';
import { getVersion } from './utils/getVersion.js';
import { parseSkills } from './utils/parsers/zzzCharacter.js';

const gameId = 'wuthering-waves';
const gameUrl = 'ww';
const dataType = 'character';

const CATEGORIES = [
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

const TYPE_CONVERSION = {
  0: 'basicAttack',
  1: 'heavyAttack',
  2: 'resonanceLiberation',
  3: 'introSkill',
  4: 'resonanceSkill',
  5: 'echoSkill',
  12: 'tuneRupture',
  14: 'hack',
  15: 'tuneConcord',
};

function normalizeDamageData(rawDamageData) {
  const lookup = {};

  for (const { rate_lv, element_power = 0, energy = 0, weakness_lvl = 0, type } of Object.values(rawDamageData)) {
    const termKey = String(rate_lv[0] / 10000);

    if (lookup[termKey]) continue;

    lookup[termKey] = {
      type: TYPE_CONVERSION[type],
      concerto: element_power / 100,
      energy: energy / 100,
      offTuneBuildup: weakness_lvl / 10000,
    };
  }

  return lookup;
}

function editSkills(name, skills, scraped) {
  let disputed = false;

  function logDispute(message) {
    if (!disputed) {
      disputed = true;
      console.log(name);
    };

    console.log(message);
  }

  for (const { key, category } of CATEGORIES) {
    const { actions } = skills[category];

    const rawDamageData = scraped.skill_trees[key].skill.damage;
    const damageData = normalizeDamageData(rawDamageData);

    for (const [index, action] of actions.entries()) {
      let firstType;
      let concertoSum = 0;
      let energySum = 0;
      let offTuneBuildupSum = 0;
      for (const { mv, times = 1 } of action.damage?.multipliers ?? []) {
        if (!mv || typeof mv === 'number') continue;
        const { type, concerto = 0, energy = 0, offTuneBuildup = 0 } = damageData[String(mv[0])] ?? {};
        firstType ??= type;
        concertoSum += concerto * times;
        energySum += energy * times;
        offTuneBuildupSum += offTuneBuildup * times;
      }

      const roundedConcerto = Math.round(concertoSum * 100) / 100;
      const roundedEnergy = Math.round(energySum * 100) / 100;
      const roundedBuildup = Math.round(offTuneBuildupSum * 10000) / 10000;

      const storedConcerto = action.concerto ?? 0;
      const storedEnergy = action.restoreEnergy?.mv ?? 0;
      const storedBuildup = action.damage?.offTuneBuildup ?? 0;

      let manuallyAddedConcerto = 0;
      if (category === 'resonanceLiberation' && action.type === 'resonanceLiberation') manuallyAddedConcerto = 20;
      if (category === 'introSkill' && action.type === 'introSkill') manuallyAddedConcerto = 10;

      if (roundedConcerto !== (storedConcerto - manuallyAddedConcerto)) {
        //logDispute(`${category}.${index}: Concerto: ${roundedConcerto} (Scraped) vs ${storedConcerto} (Stored), Difference: ${(storedConcerto - roundedConcerto).toFixed(2)}`);
      }

      if (roundedEnergy !== storedEnergy) {
        //logDispute(`${category}.${index}: Energy: ${roundedEnergy} (Scraped) vs ${storedEnergy} (Stored), Difference: ${(storedEnergy - roundedEnergy).toFixed(2)}`);
      }

      if (roundedBuildup !== storedBuildup) {
        //logDispute(`${category}.${index}: OffTuneBuildup: ${roundedBuildup} (Scraped) vs ${storedBuildup} (Stored), Difference: ${(storedBuildup - roundedBuildup).toFixed(2)}`);
      }

      let damageType = action.damage?.type ?? action.type;
      if (damageType === 'mid-airAttack' || damageType === 'dodgeCounter') damageType = 'basicAttack';
      if (!action.damage?.multipliers) damageType = undefined;
      if (firstType !== damageType) {
        logDispute(`${category}.${index}: Type: ${firstType} (Scraped) vs ${damageType} (Stored)`);
      }
    }
  }

  if (disputed) {
    console.log();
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

    const scraped = await fetchJson(`${base}${id}.json`);
    editSkills(name, charData.skills, scraped);
  }

  // await writeJson(file, data);
}

await main();
