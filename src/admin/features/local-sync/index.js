import { HardDrive } from 'lucide-react';
import { lazy } from 'react';

const LocalSyncPage = lazy(() => import('./LocalSyncPage'));

export const localSyncRoute = {
  path: 'local-sync',
  label: 'Local Log Sync',
  Icon: HardDrive,
  Component: LocalSyncPage,
};
