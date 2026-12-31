import { HeartPulse } from 'lucide-react';
import { lazy } from 'react';

const LoaLogsHealthPage = lazy(() => import('./LoaLogsHealthPage'));

export const loalogsHealthRoute = {
  path: 'loalogs-health',
  label: 'LoaLogs Health',
  group: 'loalogs',
  Icon: HeartPulse,
  Component: LoaLogsHealthPage,
};
