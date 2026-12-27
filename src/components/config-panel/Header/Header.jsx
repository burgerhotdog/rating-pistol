import { useState } from 'react';
import { Avatar, CardHeader, Checkbox, Chip, IconButton, Stack } from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import Star from '@mui/icons-material/Star';
import StarBorder from '@mui/icons-material/StarBorder';
import { useUser } from '@/contexts';
import { useData, usePageParams } from '@/hooks';
import { formatStr, getIdIcon } from '@/utils';
import EditDialog from './EditDialog';

const Header = () => {
  const { gameId, charId } = usePageParams();
  const { pinnedIds, updatePinnedIds } = useUser();
  const charData = useData('character')[charId];
  const element = useData('element')[charData.element];
  const type = useData('type')[charData.type];
  const [open, setOpen] = useState(false);

  const isPinned = pinnedIds[gameId] === charId;

  return (
    <CardHeader
      avatar={<Avatar src={getIdIcon(gameId, 'character', charId)} alt={charData.name} />}
      title={charData.name}
      slotProps={{
        title: {
          noWrap: true,
          sx: {
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }
        }
      }}
      subheader={(
        <Stack
          direction="row"
          spacing={0.5}
          sx={{ minWidth: 0, overflow: 'hidden' }}
        >
          <Chip
            variant="outlined"
            avatar={<Avatar src={element.icon} />}
            label={formatStr(charData.element)}
            sx={{
              fontWeight: 'bold',
              color: element.color,
            }}
          />
          <Chip
            variant="outlined"
            avatar={<Avatar src={type.icon} />}
            label={formatStr(charData.type)}
            sx={{
              minWidth: 0,
              fontWeight: 'bold',
              '& .MuiChip-label': {
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              },
            }}
          />
        </Stack>
      )}
      action={(
        <Stack direction="row" spacing={0.5}>
          <Checkbox
            checked={isPinned}
            onChange={() => updatePinnedIds(gameId, charId)}
            icon={<StarBorder />}
            checkedIcon={<Star />}
          />
          <IconButton
            onClick={() => setOpen(true)}
            sx={{ alignSelf: 'center' }}
          >
            <EditIcon />
          </IconButton>
          <EditDialog
            open={open}
            onClose={() => setOpen(false)}
          />
        </Stack>
      )}
      sx={{
        '& .MuiCardHeader-content': {
          minWidth: 0,
          overflow: 'hidden',
        },
      }}
    />
  );
};

export default Header;
