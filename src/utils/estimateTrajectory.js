import { lerp } from './math';

export function estimateDay(inputDps, ceiling, progression, fit) {
  if (inputDps >= ceiling) {
    return Infinity;
  }

  if (inputDps > progression.at(-1).mean) {
    return (fit.A / (ceiling - inputDps)) ** (1 / fit.k);
  }

  const datapoint = progression.find(({ mean }) => mean === inputDps);

  if (datapoint) {
    return datapoint.day;
  }

  const hiIndex = progression.findIndex(({ mean }) => mean > inputDps);
  const hi = progression[hiIndex];
  const lo = progression[hiIndex - 1];

  const t = (inputDps - lo.mean) / (hi.mean - lo.mean);
  return lerp(lo.day, hi.day, t);
}

export function estimateDps(inputDay, ceiling, progression, fit) {
  if (inputDay > progression.at(-1).day) {
    return ceiling - fit.A * inputDay ** -fit.k;
  }

  const datapoint = progression.find(({ day }) => day === inputDay);

  if (datapoint) {
    return datapoint.mean;
  }

  const hiIndex = progression.findIndex(({ day }) => day > inputDay);
  const hi = progression[hiIndex];
  const lo = progression[hiIndex - 1];

  const t = (inputDay - lo.day) / (hi.day - lo.day);
  return lerp(lo.mean, hi.mean, t);
}
