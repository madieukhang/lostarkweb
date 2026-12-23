import { Activity } from 'lucide-react';
import { lazy } from 'react';

const SyncHealthPage = lazy(() => import('./SyncHealthPage'));

export const syncHealthRoute = {
  path: 'sync-health',
  label: 'Sync Health',
  Icon: Activity,
  Component: SyncHealthPage,
};
