import assert from 'node:assert/strict';
import test from 'node:test';
import {
  normalizeAdminScale,
  normalizeAdminTheme,
} from '../src/admin/lib/preferences.js';

test('normalizeAdminTheme defaults to graphite and accepts light', () => {
  assert.equal(normalizeAdminTheme('graphite'), 'graphite');
  assert.equal(normalizeAdminTheme('light'), 'light');
  assert.equal(normalizeAdminTheme('dark'), 'graphite');
  assert.equal(normalizeAdminTheme(''), 'graphite');
  assert.equal(normalizeAdminTheme(null), 'graphite');
  assert.equal(normalizeAdminTheme(undefined), 'graphite');
});

test('normalizeAdminScale defaults to medium and accepts compact, medium, large', () => {
  assert.equal(normalizeAdminScale('compact'), 'compact');
  assert.equal(normalizeAdminScale('medium'), 'medium');
  assert.equal(normalizeAdminScale('large'), 'large');
  assert.equal(normalizeAdminScale('huge'), 'medium');
  assert.equal(normalizeAdminScale(''), 'medium');
  assert.equal(normalizeAdminScale(null), 'medium');
  assert.equal(normalizeAdminScale(undefined), 'medium');
});
