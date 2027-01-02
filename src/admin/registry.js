import { autoListRoute } from './features/auto-list';
import { botSettingsRoute } from './features/bot-settings';
import { goldRoute } from './features/gold';
import { listManagerRoute } from './features/list-manager';
import { loalogsHealthRoute } from './features/loalogs-health';
import { localSyncRoute } from './features/local-sync';
import { memberStatsRoute } from './features/member-stats';
import { raidCheckRoute } from './features/raid-check';
import { syncHealthRoute } from './features/sync-health';

export const ADMIN_ROUTES = [
  { ...raidCheckRoute, group: 'raid' },
  { ...memberStatsRoute, group: 'raid' },
  { ...goldRoute, group: 'raid' },
  { ...syncHealthRoute, group: 'raid' },
  { ...localSyncRoute, group: 'raid' },
  { ...botSettingsRoute, group: 'raid' },
  { ...autoListRoute, group: 'loalogs' },
  { ...loalogsHealthRoute, group: 'loalogs' },
  { ...listManagerRoute, group: 'loalogs' },
];
