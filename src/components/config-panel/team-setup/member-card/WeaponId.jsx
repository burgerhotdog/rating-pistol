import { useMemo } from 'react';
import { useData, usePageParams } from '@/hooks';
import { getDefaultWeapRank, getIdIcon } from '@/utils';
import { Autocomplete } from '../../../Autocomplete';

const WeaponId = ({ memberId, weaponId, member, setMember }) => {
  const { gameId } = usePageParams();
  const charDatas = useData('character');
  const weapDatas = useData('weapon');

  const memberType = charDatas[memberId]?.type;

  const options = useMemo(
    () => Object.values(weapDatas)
      .filter((weapData) => weapData.type === memberType)
      .sort((a, b) =>
        b.quality - a.quality ||
        b.version - a.version ||
        b.id - a.id
      )
      .map((data) => ({
        ...data,
        icon: getIdIcon(gameId, 'weapon', data.id),
      })),
    [gameId, weapDatas, memberType],
  );

  return (
    <Autocomplete
      options={options}
      groupBy={(weapon) => weapon.quality}
      valueId={weaponId}
      onChange={(weaponId) => setMember({
        ...member,
        weaponId,
        weaponRank: weaponId && getDefaultWeapRank(gameId, weaponId),
      })}
      label="Weapon"
      disabled={!memberId}
      fullWidth
    />
  );
};

export default WeaponId;
