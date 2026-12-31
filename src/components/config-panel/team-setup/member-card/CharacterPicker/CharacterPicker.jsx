import { useState } from 'react';
import {
  Box,
  Card,
  CardActionArea,
  CardMedia,
  IconButton,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { useBuilds, useData, usePageParams } from '@/hooks';
import { initMember, getIdIcon } from '@/utils';
import CharacterPickerDialog from './CharacterPickerDialog';

const CharacterPicker = ({ member, setMember, allyIds }) => {
  const { gameId, charId } = usePageParams();
  const builds = useBuilds();
  const [open, setOpen] = useState(false);

  const charDatas = useData('character');
  const memberData = charDatas[member.id];

  const disabled = member.id === charId;

  return (
    <>
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 0.5,
          '&:hover .member-remove-btn': {
            opacity: 1,
            pointerEvents: 'auto',
          },
        }}
      >
        <Box sx={{ position: 'relative' }}>
          <Card sx={{ width: 80 }}>
            <CardActionArea onClick={() => setOpen(true)} disabled={disabled}>
              <CardMedia
                image={getIdIcon(gameId, 'character', member.id)}
                title={memberData?.name ?? null}
                sx={{ width: 80, height: 80 }}
              />
            </CardActionArea>
          </Card>

          {!disabled && (
            <IconButton
              className="member-remove-btn"
              onClick={(e) => {
                e.stopPropagation();
                setMember(initMember(gameId));
              }}
              sx={{
                position: 'absolute',
                top: -6,
                right: -6,
                bgcolor: 'background.paper',
                border: '1px solid',
                borderColor: 'divider',
                width: 18,
                height: 18,
                opacity: 0,
                pointerEvents: 'none',
                transition: 'opacity 0.15s',
                '&:hover': {
                  bgcolor: 'error.main',
                  color: '#fff',
                  borderColor: 'error.main',
                },
              }}
            >
              <CloseIcon />
            </IconButton>
          )}
        </Box>
        <Typography variant="caption">
          {memberData?.name ?? '—'}
        </Typography>
      </Box>

      <CharacterPickerDialog
        open={open}
        onClose={() => setOpen(false)}
        onSelect={(id) => setMember(initMember(gameId, id, builds[id]))}
        allyIds={allyIds}
      />
    </>
  );
};

export default CharacterPicker;
