import { CHARACTER, GI, WW } from '@/data';
import { evaluateFilter, resolveBuffSpecs, toMergedObj } from '@/utils';
import { countGeoConstructs } from '../mechanics/geo-constructs';

function evaluateSpecial(ctx, special, effOwnerId, event, fieldId) {
  const gameId = ctx.cache.gameId
  const onFieldId = ctx.states.onFieldId;
  const ownerElem = CHARACTER[gameId][effOwnerId]?.element;
  const actionElem = event.action?.damage?.element;
  const rxnElems = event.reaction?.elements ?? [];
  const nsState = ctx.states.nightsoul?.[effOwnerId];

  switch (special) {
    case 'linnea_a4': {
      if (fieldId === onFieldId) {
        return Object.hasOwn(CHARACTER[GI][onFieldId], 'moonsign');
      } else {
        if (fieldId !== 10000130) return false;
        return !Object.hasOwn(CHARACTER[GI][onFieldId], 'moonsign');
      }
    }

    case 'illuga_constructs1':
    case 'illuga_constructs2':
    case 'illuga_constructs3': {
      return (
        event.action?.ref === 'elementalBurst.0' &&
        countGeoConstructs(ctx) === Number(special.at(-1))
      );
    }

    case 'furina1':
    case 'furina2':
    case 'furina3':
    case 'furina4': {
      if (
        event.action?.ref !== 'elementalSkill.2' &&
        event.action?.ref !== 'elementalSkill.3' &&
        event.action?.ref !== 'elementalSkill.4'
      ) return false;

      const required = Number(special.at(-1));

      const count = Object.values(ctx.states.memberHealth)
        .filter((health) => health > 0.5)
        .length;

      return count === required;
    }

    case 'chiori_tamato2':
      return countGeoConstructs(ctx) > 0;

    case 'iansanMovement': {
      const { action } = event;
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

      const required = Number(special.slice(15));
      const lohenBaseAtk = ctx.buildMaps[10000129].baseAtk;
      const threshold = required * lohenBaseAtk;

      return damage >= threshold;
    }

    case 'lohen_willToWin': {
      return event?.action?.damage;
    }

    case 'symphonistOfScents':
      return event?.action?.ownerId === effOwnerId;

    case 'cinderCityPyro1':
      return rxnElems.includes('pyro') && rxnElems.includes(ownerElem);
    case 'cinderCityPyro2':
      return rxnElems.includes('pyro') && rxnElems.includes(ownerElem) && nsState.blessing;
    case 'cinderCityElectro1':
      return rxnElems.includes('electro') && rxnElems.includes(ownerElem);
    case 'cinderCityElectro2':
      return rxnElems.includes('electro') && rxnElems.includes(ownerElem) && nsState.blessing;
    case 'cinderCityHydro1':
      return rxnElems.includes('hydro') && rxnElems.includes(ownerElem);
    case 'cinderCityHydro2':
      return rxnElems.includes('hydro') && rxnElems.includes(ownerElem) && nsState.blessing;
    case 'cinderCityDendro1':
      return rxnElems.includes('dendro') && rxnElems.includes(ownerElem);
    case 'cinderCityDendro2':
      return rxnElems.includes('dendro') && rxnElems.includes(ownerElem) && nsState.blessing;
    case 'cinderCityAnemo1':
      return rxnElems.includes('anemo') && rxnElems.includes(ownerElem);
    case 'cinderCityAnemo2':
      return rxnElems.includes('anemo') && rxnElems.includes(ownerElem) && nsState.blessing;
    case 'cinderCityGeo1':
      return rxnElems.includes('geo') && rxnElems.includes(ownerElem);
    case 'cinderCityGeo2':
      return rxnElems.includes('geo') && rxnElems.includes(ownerElem) && nsState.blessing;
    case 'cinderCityCryo1':
      return rxnElems.includes('cryo') && rxnElems.includes(ownerElem);
    case 'cinderCityCryo2':
      return rxnElems.includes('cryo') && rxnElems.includes(ownerElem) && nsState.blessing;

    case 'celestialGift1':
      return actionElem === ownerElem;
    case 'celestialGift2': {
      const onFieldElem = CHARACTER[gameId][onFieldId].element;
      return actionElem === ownerElem || actionElem === onFieldElem;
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

export function createEventFilter(ctx) {
  const { cache, states } = ctx;
  const { gameId } = cache;
  const { globalEffects, memberEffects } = states;

  return (filter, effOwnerId, event, fieldId) => {
    if (filter?.special) {
      return evaluateSpecial(ctx, filter.special, effOwnerId, event, fieldId);
    }

    return evaluateFilter({
      ...event,
      states,
      character: CHARACTER[gameId][fieldId],
      field: fieldId === states.onFieldId ? 'onField' : 'offField',
      health: states.memberHealth[fieldId],
      onFieldHealth: states.memberHealth[states.onFieldId],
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
}
