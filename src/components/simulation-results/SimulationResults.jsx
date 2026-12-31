import { useState } from 'react';
import { Box, Skeleton, Stack, Tab } from '@mui/material';
import { Info, Timeline, Science } from '@mui/icons-material';
import { Tabs } from '@/components/Colored';
import { useAccent, useData, useSimulation } from '@/hooks';
import Overview from './0-overview';
import Equips from './1-equips';
import Lab from './3-lab';

const SimulationResults = ({ team, config }) => {
  const accent = useAccent();
  const langData = useData('lang');
  const results = useSimulation(team, config);
  const [tab, setTab] = useState(0);

  if (results.disabled) return;

  return (
    <Stack spacing={1} sx={{ flex: 1 }}>
      <Tabs
        color={accent}
        value={tab}
        onChange={(_, value) => setTab(value)}
        textColor="inherit"
        centered
      >
        <Tab
          value={0}
          icon={<Info />}
          iconPosition="start"
          label="Overview"
        />

        <Tab
          value={1}
          icon={<Timeline />}
          iconPosition="start"
          label={`${langData.Equip} Stats`}
        />

        <Tab
          value={2}
          icon={<Science />}
          iconPosition="start"
          label="Lab"
        />
      </Tabs>

      {tab === 0 && <Overview results={results} />}
      {tab === 1 && <Equips results={results} />}
      {results.labContext && results.userDps != null ? (
        <Box sx={{ display: tab === 2 ? 'flex' : 'none', flex: 1 }}>
          <Lab results={results} />
        </Box>
      ) : tab === 2 && <Skeleton variant="rectangular" />}
    </Stack>
  );
};

export default SimulationResults;
