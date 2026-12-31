import { Sparkles } from 'lucide-react';
import { lazy } from 'react';

const AutoListPage = lazy(() => import('./AutoListPage'));

export const autoListRoute = {
  path: 'auto-list',
  label: 'Auto-List Support',
  group: 'loalogs',
  Icon: Sparkles,
  Component: AutoListPage,
};
