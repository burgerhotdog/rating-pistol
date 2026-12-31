import { useEffect, useMemo, useRef, useState } from 'react';
import { Swords, Boxes } from 'lucide-react';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Card,
  CardHeader,
  Chip,
  CircularProgress,
  FormControlLabel,
  Stack,
  Tab,
  TextField,
  Typography,
} from '@mui/material';
import { HSR } from '@/data';
import { Switch, Tabs } from '@/components/Colored';
import { useAccent, useData } from '@/hooks';
import { getIdIcon } from '@/utils';
import { MultiAutocomplete } from '../../Autocomplete';
import SetCounts from '../../config-panel/team-setup/member-card/SetCounts';
import WeaponsDialog from './WeaponsDialog';
import SetsDialog from './SetsDialog';

const Lab = ({ results }) => {
  const accent = useAccent();
  const characters = useData('character');
  const weapons = useData('weapon');
  const sets = useData('set');
  const workerRef = useRef(null);
  const [tab, setTab] = useState(0);
  const [normalize, setNormalize] = useState(true);
  const [weaponIds, setWeaponIds] = useState([]);
  const [setCounts, setSetCounts] = useState({});
  const [configurations, setConfigurations] = useState([]);
  const [comparisonResults, setComparisonResults] = useState({});
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const { labContext, userMember, userDps } = results;
  const { gameId } = labContext.cache;

  const weaponOptions = useMemo(() => Object.values(weapons)
    .filter((weapon) =>
      !weapon.disabled &&
      weapon.type === characters[userMember.id].type &&
      weapon.id !== userMember.weaponId
    )
    .sort((a, b) => b.quality - a.quality || b.version - a.version || b.id - a.id)
    .map((data) => ({ ...data, icon: getIdIcon(gameId, 'weapon', data.id) })),
  [gameId, weapons, characters, userMember]);

  useEffect(() => () => {
    workerRef.current?.terminate();
  }, []);

  const clearResults = (type) => {
    setComparisonResults((previous) => ({ ...previous, [type]: null }));
    setError('');
  };

  const runComparison = (type, selections) => {
    setError('');
    setRunning(true);
    setComparisonResults((previous) => ({ ...previous, [type]: null }));

    let worker;
    try {
      worker = new Worker(
        new URL('../../../workers/simulation/lab-tests/worker.js', import.meta.url),
        { type: 'module' },
      );
      workerRef.current = worker;
      const fail = (message) => {
        setError(message);
        setRunning(false);
        worker.terminate();
        workerRef.current = null;
      };
      worker.onmessage = ({ data }) => {
        setComparisonResults((previous) => ({ ...previous, [data.type]: data.results }));
        setRunning(false);
        worker.terminate();
        workerRef.current = null;
      };
      worker.onerror = (event) => {
        event.preventDefault();
        fail(event.message || 'The comparison worker failed.');
      };
      worker.onmessageerror = () => fail('The comparison worker returned an unreadable result.');
      worker.postMessage({ ...labContext, type, selections });
    } catch (cause) {
      worker?.terminate();
      workerRef.current = null;
      setRunning(false);
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  };

  const addConfiguration = () => {
    const key = JSON.stringify(setCounts);
    if (!configurations.some((configuration) => JSON.stringify(configuration) === key)) {
      setConfigurations((previous) => [...previous, setCounts]);
      clearResults('sets');
    }
    setSetCounts({});
  };

  return (
    <Card component={Stack} sx={{ flex: 1 }}>
      <CardHeader title="Comparisons" />
      <Stack direction="row">
        <Tabs
          color={accent}
          value={tab}
          onChange={(_, value) => { setTab(value); setError(''); }}
          textColor="inherit"
          orientation="vertical"
        >
          <Tab value={0} title="Weapons" icon={<Swords size={24} />} />
          <Tab value={1} title="Sets" icon={<Boxes size={24} />} />
        </Tabs>

        <Box sx={{ flex: 1, minWidth: 0, minHeight: 0, overflowY: 'auto', px: 2, pb: 2 }}>
          {tab === 0 ? (
            <Stack spacing={2}>
              <MultiAutocomplete
                options={weaponOptions}
                value={weaponOptions.filter((weapon) => weaponIds.includes(weapon.id))}
                onChange={(value) => {
                  setWeaponIds(value.map((weapon) => weapon.id));
                  clearResults('weapons');
                }}
                groupBy={(weapon) => `${weapon.quality}-Star`}
                getChipLabel={(option) => option?.name ?? ''}
                disabled={running}
                label="Weapons to compare"
              />
              <FormControlLabel
                label="Normalize crit ratio & energy"
                control={<Switch color={accent} checked={normalize} onChange={(event) => setNormalize(event.target.checked)} />}
              />
              <Button
                variant="contained"
                disabled={running || !weaponIds.length}
                onClick={() => runComparison('weapons', weaponIds)}
              >
                Compare weapons
              </Button>
              {comparisonResults.weapons && (
                <WeaponsDialog
                  userMember={userMember}
                  userDps={userDps}
                  weaponResults={comparisonResults.weapons}
                  normalize={normalize}
                />
              )}
            </Stack>
          ) : gameId === HSR ? (
            <Typography>Set comparisons are not available for Honkai: Star Rail.</Typography>
          ) : (
            <Stack spacing={2}>
              <SetCounts
                memberId={userMember.id}
                setCounts={setCounts}
                onChange={setSetCounts}
                disabled={running}
                excludeDisabled
              />
              <Button
                variant="outlined"
                disabled={running || !Object.keys(setCounts).length}
                onClick={addConfiguration}
              >
                Add set configuration
              </Button>
              <Stack direction="row" gap={1} sx={{ flexWrap: 'wrap' }}>
                {configurations.map((configuration) => {
                  const key = JSON.stringify(configuration);
                  const label = Object.entries(configuration)
                    .map(([id, count]) => `${sets[id].name} (${count}pc)`)
                    .join(' + ');
                  return (
                    <Chip
                      key={key}
                      label={label}
                      disabled={running}
                      onDelete={() => {
                        setConfigurations((previous) => previous.filter((item) => JSON.stringify(item) !== key));
                        clearResults('sets');
                      }}
                    />
                  );
                })}
              </Stack>
              <Button
                variant="contained"
                disabled={running || !configurations.length}
                onClick={() => runComparison('sets', configurations)}
              >
                Compare sets
              </Button>
              {comparisonResults.sets && (
                <SetsDialog userMember={userMember} userDps={userDps} setResults={comparisonResults.sets} />
              )}
            </Stack>
          )}
          {running && <Stack direction="row" spacing={1} sx={{ mt: 2, alignItems: 'center' }}><CircularProgress size={20} /><Typography>Running comparison...</Typography></Stack>}
          {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
        </Box>
      </Stack>
    </Card>
  );
};

export default Lab;
