import { ShieldAlert } from 'lucide-react';
import { lazy } from 'react';

const ListManagerPage = lazy(() => import('./ListManagerPage'));

export const listManagerRoute = {
  path: 'list-manager',
  label: 'List Manager',
  group: 'loalogs',
  Icon: ShieldAlert,
  Component: ListManagerPage,
};
