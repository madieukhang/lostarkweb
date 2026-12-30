import { botSettingsRoute } from './features/bot-settings';
import { goldRoute } from './features/gold';
import { localSyncRoute } from './features/local-sync';
import { raidCheckRoute } from './features/raid-check';
import { syncHealthRoute } from './features/sync-health';

export const ADMIN_ROUTES = [
  raidCheckRoute,
  goldRoute,
  syncHealthRoute,
  localSyncRoute,
  botSettingsRoute,
];
