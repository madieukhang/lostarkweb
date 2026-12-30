import { SlidersHorizontal } from 'lucide-react';
import { lazy } from 'react';

const BotSettingsPage = lazy(() => import('./BotSettingsPage'));

export const botSettingsRoute = {
  path: 'bot-settings',
  label: 'Bot Settings',
  Icon: SlidersHorizontal,
  Component: BotSettingsPage,
};
