import { CHARACTER, GI, WW } from '@/data';
import { evaluateFilter, resolveBuffSpecs, toMergedObj } from '@/utils';
import { countGeoConstructs } from '../mechanics/geo-constructs';

function evaluateSpecial(ctx, special, effOwnerId, event, fieldId) {
  switch (special) {
    case 'linnea_a4': {
      const { onFieldId } = ctx.states;
      const isOnFieldMoonsign = Object.hasOwn(CHARACTER[GI][onFieldId], 'moonsign');

      if (fieldId === onFieldId) return isOnFieldMoonsign;
      if (fieldId !== 10000130) return false;
      return !isOnFieldMoonsign;
    }

    case 'illuga_constructs1':
    case 'illuga_constructs2':
    case 'illuga_constructs3': {
      return (
        event.action?.ref === 'elementalBurst.0' &&
        countGeoConstructs(ctx) === Number(special.at(-1))
      );
    }

    case 'furina_1':
    case 'furina_2':
    case 'furina_3':
    case 'furina_4': {
      if (
        event?.action?.ref !== 'elementalSkill.2' &&
        event?.action?.ref !== 'elementalSkill.3' &&
        event?.action?.ref !== 'elementalSkill.4'
      ) return false;

      const { memberHealth } = ctx.states;

      let count = 0;
      for (const member in memberHealth) {
        if (memberHealth[member] > 0.5) count++;
      }

      return count === Number(special.at(-1));
    }

    case 'chiori_tamato2':
      return countGeoConstructs(ctx) > 0;

    case 'iansanMovement': {
      const { action } = event;
      const { onFieldId } = ctx.states;
      if (fieldId !== onFieldId) return false;
      if (!action) return false;

      if (action.type === 'plungingAttack') return true;

      if ( // Kinich
        action.ownerId === 10000101 &&
        action.category === 'elementalSkill'
      ) return true;

      if ( // Mualani
        action.ownerId === 10000102 &&
        action.category === 'elementalSkill'
      ) return true;

      if ( // Chasca
        action.ownerId === 10000104 &&
        action.category === 'elementalSkill'
      ) {
        return true;
      }

      if ( // Mavuika
        action.ownerId === 10000106 &&
        (
          action.type === 'chargedAttack' ||
          action.type === 'elementalBurst'
        )
      ) return true;

      if ( // Varesa
        action.ownerId === 10000111 &&
        (
          action.type === 'chargedAttack' ||
          action.type === 'elementalSkill'
        )
      ) return true;

      return false;
    }

    case 'lohen_willToWin30':
    case 'lohen_willToWin10': {
      if (!event.action?.damage?.compressed || !event.damageSnapshot) return false;

      const {
        action, buffMap, buffSpecs, specSourceBuffMap, formula,
        splitScale = 1, dew = 1, scale = 1, scaleFlat = 0,
      } = event.damageSnapshot.unresolved;
      const specBuildMap = ctx.buildMaps[ctx.specId];
      const resolvedBuffs = ctx.specId
        ? resolveBuffSpecs(buffSpecs, toMergedObj(specBuildMap, specSourceBuffMap))
        : {};
      const damageFlat = typeof scaleFlat === 'function' ? scaleFlat(specBuildMap) : scaleFlat;
      const damageScale = typeof scale === 'function' ? scale(specBuildMap) : scale;
      const statMap = toMergedObj(ctx.buildMaps[action.ownerId], buffMap, resolvedBuffs, { damageFlat });
      const damage = formula(statMap) * splitScale * dew * damageScale;

      const threshold = Number(special.slice(15)) * ctx.buildMaps[10000129].baseAtk;

      return damage >= threshold;
    }

    case 'symphonistOfScents':
      return event?.action?.ownerId === effOwnerId;

    case 'cinderCityPyro1':
    case 'cinderCityPyro2':
    case 'cinderCityElectro1':
    case 'cinderCityElectro2':
    case 'cinderCityHydro1':
    case 'cinderCityHydro2':
    case 'cinderCityDendro1':
    case 'cinderCityDendro2':
    case 'cinderCityAnemo1':
    case 'cinderCityAnemo2':
    case 'cinderCityGeo1':
    case 'cinderCityGeo2':
    case 'cinderCityCryo1':
    case 'cinderCityCryo2': {
      const [, rawElement, rawNumber] = special.match(/^cinderCity([A-Za-z]+)(\d+)$/);
      const element = rawElement.toLowerCase();
      const ownerElement = CHARACTER[GI][effOwnerId]?.element;
      const reactionElements = event?.reaction?.elements ?? [];
      const nightsoulState = ctx.states.nightsoul?.[effOwnerId];

      return (
        reactionElements.includes(element) &&
        reactionElements.includes(ownerElement) &&
        (rawNumber === '1' || nightsoulState.blessing)
      );
    }

    case 'celestialGift_1':
    case 'celestialGift_2': {
      const damageElement = event?.action?.damage?.element;
      const ownerElement = CHARACTER[GI][effOwnerId].element;
      const onFieldElement = CHARACTER[GI][ctx.states.onFieldId].element;

      return (
        damageElement === ownerElement ||
        (special.at(-1) === '2' && damageElement === onFieldElement)
      );
    }

    case 'consumeConcerto': {
      const isCamellyaForte =
        event.action.ownerId === 1603 &&
        event.action.ref === 'forteCircuit.1';

      const isSuomingForte =
        event.action.ownerId === 1312 &&
        event.action.ref === 'resonanceSkill.0';

      return isCamellyaForte || isSuomingForte;
    }
  }
}

export function runFilter(ctx, filter, effOwnerId, event, fieldId) {
  const { cache, states } = ctx;
  const { gameId } = cache;
  const { onFieldId, globalEffects, memberEffects } = states;

  if (!filter) return true;

  if (filter.special) {
    return evaluateSpecial(ctx, filter.special, effOwnerId, event, fieldId);
  }

  return evaluateFilter({
    ...event,
    states,
    character: CHARACTER[gameId][fieldId],
    field: fieldId === onFieldId ? 'onField' : 'offField',
    health: states.memberHealth[fieldId],
    onFieldHealth: states.memberHealth[onFieldId],
    energy: states.energy[fieldId],
    attrMap: ctx.attrMaps[effOwnerId],
    get effectStacks() {
      const value = {};
      function checkStore(store) {
        for (const effectKey in store) {
          const { stacks } = store[effectKey];
          if (stacks > (value[effectKey] ?? 0)) {
            value[effectKey] = stacks;
          }
        }
      }

      checkStore(globalEffects);
      for (const id in memberEffects) {
        checkStore(memberEffects[id]);
      }

      Object.defineProperty(this, 'effectStacks', { value, enumerable: true });
      return value;
    },
    ...(gameId === GI && {
      bondOfLife: states.bondOfLife[fieldId],
      nightsoul: states.nightsoul[effOwnerId],
      radiance: states.aura.stellarConduct
        ? 'stellarConduct'
        : states.aura.stellarSwirl
          ? 'stellarSwirl'
          : null,
    }),
    ...(gameId === WW && {
      unison: states.unison[fieldId]?.timeLeft > 0,
      unisonBoon: Object.keys(states.unison[fieldId]?.boon ?? {}).length,
    }),
  }, filter);
}
