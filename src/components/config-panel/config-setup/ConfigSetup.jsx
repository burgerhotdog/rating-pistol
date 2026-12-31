import { useState } from 'react';
import { Switch } from '@/components/Colored';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Stack, Typography } from '@mui/material';
import { useAccent } from '@/hooks';

const ConfigSetupDialog = ({ config, setConfig, open, onClose }) => {
  const accent = useAccent();
  const [draft, setDraft] = useState(config);

  const onEnter = () => setDraft(config);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="xl"
      slotProps={{ transition: { onEnter } }}
    >
      <DialogTitle>
        Config Setup
      </DialogTitle>

      <DialogContent dividers>
        <Stack>
          {Object.keys(draft).map((key) => (
            <FormControlLabel
              key={key}
              label={key}
              control={
                <Switch
                  color={accent}
                  checked={draft[key]}
                  onChange={(event) => setDraft((prev) => ({ ...prev, [key]: event.target.checked }))}
                />
              }
            />
          ))}
        </Stack>
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={() => {
            setConfig(draft);
            onClose();
          }}
        >
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
};

const ConfigSetup = ({ config, setConfig }) => {
  const [open, setOpen] = useState(false);

  return (
    <Stack>
      <Typography variant="subtitle2">
        Config Setup
      </Typography>

      <Button
        onClick={() => setOpen(true)}
        sx={{ justifyContent: 'center', p: 1, borderRadius: 1 }}
      >
        Config Setup
      </Button>

      <ConfigSetupDialog
        config={config}
        setConfig={setConfig}
        open={open}
        onClose={() => setOpen(false)}
      />
    </Stack>
  );
};

export default ConfigSetup;
