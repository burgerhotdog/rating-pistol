import { useNavigate } from 'react-router-dom';
import { Avatar, Tab, Tabs } from '@mui/material';
import { useSortedBuilds, useData, usePageParams } from '@/hooks';
import { getIdIcon } from '@/utils';

const Navbar = () => {
  const { gameId, charId } = usePageParams();
  const { sortedKeys } = useSortedBuilds();
  const charDatas = useData('character');

  const navigate = useNavigate();

  return (
    <Tabs
      variant="scrollable"
      orientation="vertical"
      value={charId}
      onChange={(_, value) => {
        if (value !== charId) {
          navigate(`/${gameId}/${value}`, { replace: true });
        }
      }}
      slotProps={{ indicator: { style: { display: 'none' } } }}
    >
      {sortedKeys.map(({ id }) => {
        const { name } = charDatas[id];
        return (
          <Tab
            key={id}
            value={id}
            title={name}
            icon={<Avatar src={getIdIcon(gameId, 'character', id)} alt={name} />}
            sx={{
              minWidth: 0,
              '&:hover': { backgroundColor: 'action.hover' },
              '&.Mui-selected': { backgroundColor: 'action.selected' },
            }}
          />
        );
      })}
    </Tabs>
  );
};

export default Navbar;
