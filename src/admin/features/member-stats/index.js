import { BarChart3 } from 'lucide-react';
import { lazy } from 'react';

const MemberStatsPage = lazy(() => import('./MemberStatsPage'));

export const memberStatsRoute = {
  path: 'member-stats',
  label: 'Member Stats',
  Icon: BarChart3,
  Component: MemberStatsPage,
};
