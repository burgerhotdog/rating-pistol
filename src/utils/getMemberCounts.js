import { CHARACTER, GI, ZZZ } from '@/data';

export function getMemberCounts(gameId, memberIds) {
  const counts = {
    members: memberIds.length,
    element: {},
    ...(gameId === GI && {
      liyue: 0,
      arkhe: 0,
      nightsoul: 0,
      moonsign: 0,
      hexerei: 0,
    }),
    ...(gameId === ZZZ && {
      type: {},
      faction: {},
    }),
  };

  for (const memberId of memberIds) {
    const charData = CHARACTER[gameId][memberId];
    const charElem = charData.element;

    counts.element[charElem] = (counts.element[charElem] ?? 0) + 1;

    if (gameId === GI) {
      if (Object.hasOwn(charData, 'liyue')) counts.liyue++;
      if (Object.hasOwn(charData, 'arkhe')) counts.arkhe++;
      if (Object.hasOwn(charData, 'nightsoul')) counts.nightsoul++;
      if (Object.hasOwn(charData, 'moonsign')) counts.moonsign++;
      if (Object.hasOwn(charData, 'hexerei')) counts.hexerei++;
    }

    if (gameId === ZZZ) {
      const { type } = charData;
      counts.type[type] = (counts.type[type] ?? 0) + 1;

      const { faction } = charData;
      counts.faction[faction] = (counts.faction[faction] ?? 0) + 1;
    }
  }

  counts.uniqueElements = Object.keys(counts.element).length;

  return counts;
}
