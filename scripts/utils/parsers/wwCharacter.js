import { round } from '../../common.js';

const elements = [
  'glacio',
  'fusion',
  'electro',
  'aero',
  'spectro',
  'havoc',
];

const types = [
  'broadblade',
  'sword',
  'pistols',
  'gauntlets',
  'rectifier',
];

const statNames = {
  'HP': 'hp%',
  'HP+': 'hp%',
  'HP Up': 'hp%',
  'ATK': 'atk%',
  'ATK+': 'atk%',
  'ATK Up': 'atk%',
  'DEF': 'def%',
  'DEF+': 'def%',
  'DEF Up': 'def%',
  'Crit. Rate': 'critRate%',
  'Crit. Rate+': 'critRate%',
  'Crit. Rate Up': 'critRate%',
  'Crit. DMG': 'critDmg%',
  'Crit. DMG+': 'critDmg%',
  'Crit. DMG Up': 'critDmg%',
  'Healing Bonus': 'healingBonus%',
  'Healing Bonus+': 'healingBonus%',
  'Glacio DMG Bonus': 'glacioDmgBonus%',
  'Glacio DMG Bonus+': 'glacioDmgBonus%',
  'Fusion DMG Bonus': 'fusionDmgBonus%',
  'Fusion DMG Bonus+': 'fusionDmgBonus%',
  'Electro DMG Bonus': 'electroDmgBonus%',
  'Electro DMG Bonus+': 'electroDmgBonus%',
  'Aero DMG Bonus': 'aeroDmgBonus%',
  'Aero DMG Bonus+': 'aeroDmgBonus%',
  'Spectro DMG Bonus': 'spectroDmgBonus%',
  'Spectro DMG Bonus+': 'spectroDmgBonus%',
  'Havoc DMG Bonus': 'havocDmgBonus%',
  'Havoc DMG Bonus+': 'havocDmgBonus%',
  'Energy Regen': 'energyRegen%',
};

function segment(s) {
  const [value, times] = s.replaceAll(' ', '').split('*');

  return value.endsWith('%')
    ? ['mv', round(Number(value.slice(0, -1)) / 100, 4), Number(times ?? 1)]
    : ['flat', Number(value), Number(times ?? 1)];
}

function parseMultipliers(rawArr) {
  const multipliers = rawArr[0].split('+').map((rawHit) => {
    const [key, value, times] = segment(rawHit);
    return {
      [key]: [value],
      ...(times > 1 && { times }),
    };
  });

  for (const raw of rawArr.slice(1)) {
    for (const [i, rawHit] of raw.split('+').entries()) {
      const [key, value] = segment(rawHit);
      multipliers[i][key].push(value);
    }
  }

  return multipliers;
}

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

function parseAttr(format) {
  if (format.includes('HP')) return 'hp';
  if (format.includes('ATK')) return 'atk';
  if (format.includes('DEF')) return 'def';
  if (format.includes('Energy Regen')) return 'energyRegen%';
  if (format.includes('Tune AMP')) return 'tuneAmp';
}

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

function parseConcerto(damageDataLookup, raw) {
  let concertoSum = 0;

  for (const rawHit of raw.split('+')) {
    const [_, value, times] = segment(rawHit);
    const { concerto = 0 } = damageDataLookup[String(value)] ?? {};

    concertoSum += concerto * times;
  }

  return Math.round(concertoSum * 100) / 100;
}

function parseEnergy(damageDataLookup, raw) {
  let energySum = 0;

  for (const rawHit of raw.split('+')) {
    const [_, value, times] = segment(rawHit);
    const { energy = 0 } = damageDataLookup[String(value)] ?? {};

    energySum += energy * times;
  }

  return Math.round(energySum * 100) / 100;
}

function parseOffTuneBuildup(damageDataLookup, raw) {
  let buildupSum = 0;

  for (const rawHit of raw.split('+')) {
    const [_, value, times] = segment(rawHit);
    const { offTuneBuildup = 0 } = damageDataLookup[String(value)] ?? {};

    buildupSum += offTuneBuildup * times;
  }

  return Math.round(buildupSum * 10000) / 10000;
}

function parseSkills(data) {
  const result = {};

  for (const { key, category } of categories) {
    const { damage, level, name } = data.skill_trees[key].skill;
    const damageDataLookup = createDamageDataLookup(damage);
    const actions = [];

    for (const { format, name, param } of Object.values(level)) {
      if (!param[0][0].includes('%')) continue;

      const attr = parseAttr(format);
      const concertoSum = parseConcerto(damageDataLookup, param[0][0]);
      const energyMv = parseEnergy(damageDataLookup, param[0][0]);
      const offTuneBuildup = parseOffTuneBuildup(damageDataLookup, param[0][0]);

      actions.push({
        name,
        type: key === 1 ? 'basicAttack' : category,
        ...(concertoSum && { concerto: concertoSum }),
        ...(energyMv && { restoreEnergy: { mv: energyMv } }),
        damage: {
          ...(offTuneBuildup && { offTuneBuildup }),
          ...(attr && { attr }),
          multipliers: parseMultipliers(param[0]),
        },
      });
    }

    result[category] = { name, actions };
  }

  result.outroSkill = {
    name: data.skill_trees[8].skill.name,
    actions: [{ name: 'Outro Skill', type: 'outroSkill' }],
  };

  return result;
}

export function wwCharacter(id, data) {
  const b = data.stats[6][90];

  const s = {
    baseHp: Math.floor(b.life),
    baseAtk: Math.floor(b.atk),
    baseDef: Math.floor(b.def),
  };

  const asc = {};

  for (const v of Object.values(data.skill_trees)) {
    if (v.node_type !== 4 || !v.skill) continue;

    const stat = statNames[v.skill.name];
    if (!stat) continue;

    asc[stat] =
      (asc[stat] ?? 0)
      + Number(v.skill.param[0].replace(/%$/, '')) / 100;
  }

  for (const [stat, val] of Object.entries(asc).reverse()) {
    s[stat] = round(val, stat.endsWith('%') ? 4 : 1);
  }

  return {
    disabled: true,
    name: String(data.name),
    version: null,
    id: Number(id),
    icon: `wuthering-waves/character/${id}.webp`,
    quality: Number(data.rarity),
    element: elements[Number(data.element) - 1],
    type: types[Number(data.weapon) - 1],
    stats: s,
    effects: [],
    skills: parseSkills(data),
    memberPreset: {},
  };
}
