import { toArray } from '../../toArray';

export function normalizeStores(rawStores, { ownerId, memberIds }) {
  switch (rawStores) {
    case undefined: return [ownerId];
    case '$team':   return memberIds;
    case '$ally':   return memberIds.filter((id) => id !== ownerId);
    case '$first':  return [memberIds[0]];
    default:        return toArray(rawStores);
  }
}
