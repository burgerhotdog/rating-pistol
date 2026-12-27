export function wwSet(id, data) {
  return {
    disabled: true,
    name: String(data.name.en),
    version: null,
    id: Number(id),
    bonuses: Object.keys(data.set ?? {}).map(Number),
    halfStat: '',
    effects: [],
  };
}
