import { clamp, toStatMap, getAttr } from '@/utils';

function getLowest(healthStore) {
  let lowest;

  for (const id in healthStore) {
    if (healthStore[id] >= healthStore[lowest]) continue;
    lowest = id;
  }

  return Number(lowest);
}

export function getTargetId(ctx, target) {
  if (target === '$onField') {
    return ctx.states.onFieldId;
  }

  if (target === '$lowest') {
    return getLowest(ctx.states.memberHealth);
  }

  return target;
}

export function updateHealth(ctx, targetId, spec, action) {
  const healthStore = ctx.states.memberHealth;
  const { value, min = 0, max = 1 } = spec;

  const prev = healthStore[targetId];

  if (value > 0 && prev >= max) return;
  if (value < 0 && prev <= min) return;

  const next = clamp(prev + value, min, max);
  const diff = next - prev;
  if (diff === 0) return;

  healthStore[targetId] = next;

  if (ctx.hasRule('furina_trackFanfare')) {
    const isC2 = ctx.hasRule('furina_c2');
    const c2Mult = isC2 ? 3.5 : 1;
    const stacks = Math.round(Math.abs(diff) * 100 * c2Mult);

    const fanfareKey = ctx.cache.member[10000089].effectKeys['burst_fanfare'];

    if (!isC2) {
      ctx.runCommands([{
        type: 'apply',
        key: fanfareKey,
        spec: { stacks },
      }], 10000089, action.ownerId);
      return;
    }

    const fanfareOverflowKey = ctx.cache.member[10000089].effectKeys['c2_fanfareOverflow'];

    const currentStacks = ctx.states.memberEffects[10000089][fanfareKey]?.stacks ?? 0;
    const roomLeft = 400 - currentStacks;
    const toFanfare = Math.min(stacks, roomLeft);
    const toOverflow = stacks - toFanfare;

    if (toFanfare > 0) {
      ctx.runCommands([{
        type: 'apply',
        key: fanfareKey,
        spec: { stacks: toFanfare },
      }], 10000089, action.ownerId);
    }

    if (toOverflow > 0) {
      ctx.runCommands([{
        type: 'apply',
        key: fanfareOverflowKey,
        spec: { stacks: toOverflow },
      }], 10000089, action.ownerId);
    }
  }

  ctx.runEffects('healthUpdate', {
    ownerId: targetId,
    action,
  });
}

export function convertHealingToValue(ctx, healingSnapshot, targetId) {
  const { gameId } = ctx.cache;
  const { action, buffMap, formula } = healingSnapshot.unresolved;

  const statMapOwnerId = action.ownerId;
  const statMapOwnerIdBuildMap = ctx.buildMaps[statMapOwnerId];

  const healingStatMap = toStatMap(gameId, statMapOwnerIdBuildMap, buffMap);
  const healingValue = formula(healingStatMap);

  const { buffMap: targetBuffMap } = ctx.getBuffMap({ memberId: targetId, resolveNow: true });
  const targetStatMap = toStatMap(gameId, ctx.buildMaps[targetId], targetBuffMap);
  const maxHp = getAttr('hp', targetStatMap);
  const healingReceivedMultiplier = action.healing.true
    ? 1
    : 1 + getAttr('healingReceived%', targetStatMap);

  const healing = healingValue * healingReceivedMultiplier;
  const value = healing / maxHp;

  return { healing, value };
}
