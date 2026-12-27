export function hsrSet(id, data) {
  return {
    disabled: true,
    name: String(data.name),
    version: null,
    id: Number(id),
    bonuses: Object.keys(data.require_num ?? {}),
    halfStat: '',
    effects: [],
  };
}
