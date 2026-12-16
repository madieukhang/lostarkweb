import { Swords } from 'lucide-react';
import { lazy } from 'react';

const RaidCheckPage = lazy(() => import('./RaidCheckPage'));

export const raidCheckRoute = {
  path: 'raid-check',
  label: 'Raid Check',
  Icon: Swords,
  Component: RaidCheckPage,
};
