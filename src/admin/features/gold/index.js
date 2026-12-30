import { Coins } from 'lucide-react';
import { lazy } from 'react';

const GoldPage = lazy(() => import('./GoldPage'));

export const goldRoute = {
  path: 'gold',
  label: 'Gold Overview',
  Icon: Coins,
  Component: GoldPage,
};
