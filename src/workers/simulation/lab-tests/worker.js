import { runLabTests } from './runLabTests';

self.onmessage = ({ data }) => {
  const { cache, equipMaps, type, selections } = data;
  const results = runLabTests(cache, equipMaps, type, selections);
  self.postMessage({ type, results });
};
