import assert from 'node:assert/strict';
import test from 'node:test';
import { deriveLocalSyncIndicatorState } from '../src/admin/shell/localSyncIndicatorState.js';

test('deriveLocalSyncIndicatorState stays hidden when no file is connected', () => {
  const state = deriveLocalSyncIndicatorState({ hasFile: false, autoApplyEnabled: true });
  assert.equal(state.visible, false);
  assert.equal(state.mode, 'idle');
});

test('deriveLocalSyncIndicatorState distinguishes auto_active, auto_paused, conflict amber, applying, scanning, and error', () => {
  const autoClean = deriveLocalSyncIndicatorState({
    hasFile: true,
    hasHandle: true,
    isWatching: true,
    autoApplyEnabled: true,
    newCount: 0,
    conflictCount: 0,
  });
  assert.equal(autoClean.visible, true);
  assert.equal(autoClean.mode, 'auto_active');
  assert.equal(autoClean.tone, 'emerald');
  assert.equal(autoClean.pulse, true);
  assert.equal(autoClean.attentionCount, 0);

  const autoConflict = deriveLocalSyncIndicatorState({
    hasFile: true,
    hasHandle: true,
    isWatching: true,
    autoApplyEnabled: true,
    newCount: 1,
    conflictCount: 2,
  });
  assert.equal(autoConflict.mode, 'auto_active');
  assert.equal(autoConflict.tone, 'amber');
  assert.equal(autoConflict.attentionCount, 3);
  assert.equal(autoConflict.hasConflict, true);

  const autoPaused = deriveLocalSyncIndicatorState({
    hasFile: true,
    hasHandle: true,
    isWatching: false,
    autoApplyEnabled: true,
  });
  assert.equal(autoPaused.mode, 'auto_paused');
  assert.equal(autoPaused.tone, 'amber');
  assert.equal(autoPaused.pulse, false);

  const applying = deriveLocalSyncIndicatorState({
    hasFile: true,
    hasHandle: true,
    isWatching: true,
    autoApplyEnabled: true,
    autoScheduled: true,
  });
  assert.equal(applying.mode, 'applying');
  assert.equal(applying.tone, 'violet');
  assert.equal(applying.label, 'Đang auto-ghi...');

  const watchingOnly = deriveLocalSyncIndicatorState({
    hasFile: true,
    hasHandle: true,
    isWatching: true,
    autoApplyEnabled: false,
    newCount: 0,
  });
  assert.equal(watchingOnly.mode, 'watching');
  assert.equal(watchingOnly.tone, 'sky');

  const errorState = deriveLocalSyncIndicatorState({
    hasFile: true,
    hasHandle: true,
    isWatching: true,
    autoApplyEnabled: true,
    scanError: 'File corrupted',
  });
  assert.equal(errorState.mode, 'error');
  assert.equal(errorState.tone, 'error');
  assert.equal(errorState.pulse, false);
});
