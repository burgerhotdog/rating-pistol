import { Paper, Stack, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import {
  Area,
  ComposedChart,
  CartesianGrid,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAccent } from '@/hooks';
import { formatDmg, formatNum } from '@/utils';

function buildData(progression, userScore) {
  const data = [];
  let userDayPassed = false;

  for (const { day, mean } of progression.slice(0, -1)) {
    const datapoint = { day };

    if (!userDayPassed && mean > userScore) {
      userDayPassed = true;
      data.at(-1).dottedMean = data.at(-1).solidMean;
    }

    if (!userDayPassed) {
      datapoint.solidMean = mean;
    } else {
      datapoint.dottedMean = mean;
    }

    data.push(datapoint);
  }

  return data;
}

const TrajectoryChart = ({ scoreProgression, userScore, scoreCeiling, benchmarkDay }) => {
  const { palette } = useTheme();
  const accent = useAccent();

  const data = buildData(scoreProgression, userScore);

  return (
    <ComposedChart
      data={data}
      margin={{ top: 16 }}
      style={{ width: '100%', height: '100%' }}
      responsive
    >
      <CartesianGrid strokeDasharray="3 3" stroke={palette.divider} />

      <XAxis
        dataKey="day"
        tick={{ fontSize: 12 }}
        type="number"
        label={{
          value: 'Days',
          position: 'insideBottomRight',
          fontSize: 12,
        }}
      />

      <YAxis
        domain={[0, scoreCeiling]}
        tick={{ fontSize: 12 }}
        tickFormatter={formatDmg}
        label={{
          value: 'Team Score',
          angle: -90,
          position: 'insideLeft',
          fontSize: 12,
        }}
      />

      <ReferenceLine
        y={scoreCeiling}
        stroke={palette.warning.main}
        strokeDasharray="4 4"
        label={{
          value: 'Theoretical Max',
          position: 'insideBottomRight',
          fontSize: 12,
          fill: palette.warning.main,
        }}
      />

      <ReferenceLine
        x={benchmarkDay}
        label={{
          value: 'Benchmark',
          position: 'insideTop',
          fontSize: 12,
          fill: palette.text.secondary,
        }}
      />

      <Area
        type="monotone"
        dataKey="solidMean"
        stroke={accent}
        fill="url(#accentGradient)"
        activeDot={false}
      />

      <Area
        type="monotone"
        dataKey="dottedMean"
        stroke={accent}
        strokeDasharray="5 3"
        fill="none"
        activeDot={false}
      />

      <Tooltip
        content={({ payload }) => {
          if (!payload?.[0]?.payload) return;
          const { solidMean, dottedMean, day = 0 } = payload[0].payload;
          const value = solidMean ?? dottedMean;

          const nextScore = scoreProgression[day + 1].mean;

          const diff = nextScore - value;
          const diffPct = diff / value * 100;

          return (
            <Paper elevation={6} sx={{ px: 1, py: 0.5 }}>
              <Stack>
                <Typography variant="caption">
                  Day {Math.round(day)}
                </Typography>
                <Typography variant="caption">
                  Score: {formatNum(value ?? 0)}
                </Typography>
                <Typography variant="caption">
                  Rate: {Math.abs(diffPct).toFixed(1)}% per day
                </Typography>
              </Stack>
            </Paper>
          );
        }}
        isAnimationActive={false}
      />
    </ComposedChart>
  );
};

export default TrajectoryChart;
