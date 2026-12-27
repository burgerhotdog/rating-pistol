const ALWAYS_RESPOND = new Set([
  1509, // Lynae
  1209, // Mornye
  1510, // Luuk
  1413, // Qingxiao
]);

const IF_MODE = new Set([
  1211, // Denia
]);

export function cacheTuneStrainMaxStacks(cache) {
  let maxStacks = 1;

  for (const { id, mode } of Object.values(cache.member)) {
    if (ALWAYS_RESPOND.has(id) || (IF_MODE.has(id) && mode === 'tuneStrain')) {
      maxStacks++;
    }
  }

  cache.tuneStrainMaxStacks = maxStacks;
}
