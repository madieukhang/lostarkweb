import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveStaticPreviewMeta } from '../functions/lib/staticOgMeta.js';

const ORIGIN = 'https://la-general.pages.dev';

test('resolveStaticPreviewMeta returns Part 2 overview meta for /part2, /part2/, and /loa-on-2026', () => {
  for (const path of ['/part2', '/part2/', '/loa-on-2026', '/loa-on-2026/']) {
    const url = new URL(`${ORIGIN}${path}`);
    const meta = resolveStaticPreviewMeta(url);
    assert.ok(meta, `expected meta for ${path}`);
    assert.match(meta.title, /The Gods Collide/);
    assert.equal(meta.themeColor, '#D4AF37');
    assert.equal(meta.twitterCard, 'summary_large_image');
    assert.equal(meta.siteName, 'LA General · Part 2 Hub');
    assert.equal(meta.url, url.toString());
  }
});

test('resolveStaticPreviewMeta maps all 7 canonical Part 2 tabs distinctly', () => {
  const expected = [
    ['overview', /The Gods Collide/, '#D4AF37'],
    ['adventures-classes', /Tracer/, '#38BDF8'],
    ['combat', /Combat/, '#F59E0B'],
    ['raids-ecosystem', /Charnier/, '#EF4444'],
    ['progression-roster', /16 Slots/, '#D4AF37'],
    ['transition', /Gear Converter/, '#38BDF8'],
    ['checklist-qol', /Checklist/, '#10B981'],
  ];

  const titles = new Set();
  for (const [tab, titleRe, color] of expected) {
    const meta = resolveStaticPreviewMeta(new URL(`${ORIGIN}/part2?tab=${tab}`));
    assert.ok(meta, `expected meta for tab=${tab}`);
    assert.match(meta.title, titleRe);
    assert.equal(meta.themeColor, color);
    assert.equal(meta.twitterCard, 'summary_large_image');
    assert.ok(meta.image.startsWith('https://'));
    titles.add(meta.title);
  }

  assert.equal(titles.size, 7);
});

test('resolveStaticPreviewMeta supports legacy Part 2 tab aliases and invalid tab fallback', () => {
  assert.equal(
    resolveStaticPreviewMeta(new URL(`${ORIGIN}/part2?tab=roadmap`))?.title,
    resolveStaticPreviewMeta(new URL(`${ORIGIN}/part2?tab=overview`))?.title,
  );
  assert.equal(
    resolveStaticPreviewMeta(new URL(`${ORIGIN}/part2?tab=classes`))?.title,
    resolveStaticPreviewMeta(new URL(`${ORIGIN}/part2?tab=adventures-classes`))?.title,
  );
  assert.equal(
    resolveStaticPreviewMeta(new URL(`${ORIGIN}/part2?tab=raids`))?.title,
    resolveStaticPreviewMeta(new URL(`${ORIGIN}/part2?tab=raids-ecosystem`))?.title,
  );
  assert.equal(
    resolveStaticPreviewMeta(new URL(`${ORIGIN}/part2?tab=progression`))?.title,
    resolveStaticPreviewMeta(new URL(`${ORIGIN}/part2?tab=progression-roster`))?.title,
  );
  assert.equal(
    resolveStaticPreviewMeta(new URL(`${ORIGIN}/part2?tab=unknown-xyz`))?.title,
    resolveStaticPreviewMeta(new URL(`${ORIGIN}/part2`))?.title,
  );
});

test('resolveStaticPreviewMeta returns /stats meta and ignores unrelated or asset routes', () => {
  const stats = resolveStaticPreviewMeta(new URL(`${ORIGIN}/stats`));
  assert.ok(stats);
  assert.match(stats.title, /Thống kê/);
  assert.equal(stats.themeColor, '#8b5cf6');
  assert.equal(stats.image, `${ORIGIN}/og-image.png`);
  assert.equal(stats.twitterCard, 'summary_large_image');

  for (const path of ['/', '/c/SomeChar', '/?lobby=a,b', '/api/check', '/og-image.png', '/admin/raid-check']) {
    assert.equal(resolveStaticPreviewMeta(new URL(`${ORIGIN}${path}`)), null, `expected null for ${path}`);
  }
});

test('resolveStaticPreviewMeta maps /transition, /transition-key-dates, and all 5 tabs', () => {
  for (const path of ['/transition', '/transition/', '/transition-key-dates', '/transition-key-dates/']) {
    const meta = resolveStaticPreviewMeta(new URL(`${ORIGIN}${path}`));
    assert.ok(meta, `expected meta for ${path}`);
    assert.match(meta.title, /Lost Ark Transition/);
    assert.equal(meta.themeColor, '#38BDF8');
    assert.equal(meta.twitterCard, 'summary_large_image');
    assert.equal(meta.siteName, 'LA General · Transition Hub');
  }

  const tabs = [
    ['overview', /Key Dates/, '#38BDF8'],
    ['before-transition', /Checklist/, '#F59E0B'],
    ['transfer-matrix', /KHÔNG được chuyển/, '#EF4444'],
    ['optout-platform', /STOVE/, '#D4AF37'],
    ['faq', /34 câu FAQ/, '#10B981'],
  ];

  const titles = new Set();
  for (const [tab, re, color] of tabs) {
    const meta = resolveStaticPreviewMeta(new URL(`${ORIGIN}/transition?tab=${tab}`));
    assert.ok(meta, `expected meta for tab=${tab}`);
    assert.match(meta.title, re);
    assert.equal(meta.themeColor, color);
    titles.add(meta.title);
  }
  assert.equal(titles.size, 5);

  assert.equal(
    resolveStaticPreviewMeta(new URL(`${ORIGIN}/transition?tab=stove`))?.title,
    resolveStaticPreviewMeta(new URL(`${ORIGIN}/transition?tab=optout-platform`))?.title,
  );
  assert.equal(
    resolveStaticPreviewMeta(new URL(`${ORIGIN}/transition?tab=invalid-tab`))?.title,
    resolveStaticPreviewMeta(new URL(`${ORIGIN}/transition`))?.title,
  );
});

test('resolveStaticPreviewMeta maps /patch-notes, /part2-patch-notes, and all 7 tabs', () => {
  for (const path of ['/patch-notes', '/patch-notes/', '/part2-patch-notes', '/part2-patch-notes/']) {
    const meta = resolveStaticPreviewMeta(new URL(`${ORIGIN}${path}`));
    assert.ok(meta, `expected meta for ${path}`);
    assert.match(meta.title, /Patch Notes Part 2/);
    assert.equal(meta.themeColor, '#10B981');
    assert.equal(meta.twitterCard, 'summary_large_image');
    assert.equal(meta.siteName, 'LA General · Patch Notes Hub');
    assert.equal(meta.image, `${ORIGIN}/patch-notes/hero.webp`);
  }

  const tabs = [
    ['raids-gold', /Raids & Gold/, '#10B981'],
    ['gear-honing', /16 slot/, '#D4AF37'],
    ['gems-builds', /Gem Lv\.12/, '#38BDF8'],
    ['balance', /Class Balance 30 Class/, '#F59E0B'],
    ['story-activities', /Tracer/, '#8B5CF6'],
    ['world-roster', /Aldebaran/, '#14B8A6'],
    ['events-updates', /Ark Booster/, '#EF4444'],
  ];

  const titles = new Set();
  for (const [tab, re, color] of tabs) {
    const meta = resolveStaticPreviewMeta(new URL(`${ORIGIN}/patch-notes?tab=${tab}`));
    assert.ok(meta, `expected meta for tab=${tab}`);
    assert.match(meta.title, re);
    assert.equal(meta.themeColor, color);
    titles.add(meta.title);
  }
  assert.equal(titles.size, 7);

  assert.equal(
    resolveStaticPreviewMeta(new URL(`${ORIGIN}/patch-notes?tab=raids`))?.title,
    resolveStaticPreviewMeta(new URL(`${ORIGIN}/patch-notes?tab=raids-gold`))?.title,
  );
  assert.equal(
    resolveStaticPreviewMeta(new URL(`${ORIGIN}/patch-notes?tab=classes`))?.title,
    resolveStaticPreviewMeta(new URL(`${ORIGIN}/patch-notes?tab=balance`))?.title,
  );
  assert.equal(
    resolveStaticPreviewMeta(new URL(`${ORIGIN}/patch-notes?tab=express`))?.title,
    resolveStaticPreviewMeta(new URL(`${ORIGIN}/patch-notes?tab=events-updates`))?.title,
  );
  assert.equal(
    resolveStaticPreviewMeta(new URL(`${ORIGIN}/patch-notes?tab=unknown-xyz`))?.title,
    resolveStaticPreviewMeta(new URL(`${ORIGIN}/patch-notes`))?.title,
  );
});

test('resolveStaticPreviewMeta maps /game-guide, /guide, and all 9 categories', () => {
  for (const path of ['/game-guide', '/game-guide/', '/guide', '/guide/']) {
    const meta = resolveStaticPreviewMeta(new URL(`${ORIGIN}${path}`));
    assert.ok(meta, `expected meta for ${path}`);
    assert.match(meta.title, /Game Guide Part 2/);
    assert.equal(meta.themeColor, '#6366F1');
    assert.equal(meta.twitterCard, 'summary_large_image');
    assert.equal(meta.siteName, 'LA General · Game Guide Hub');
  }

  const cats = [
    ['part2', /Tóm tắt thay đổi/, '#6366F1'],
    ['basics', /Ark Booster/, '#38BDF8'],
    ['progression', /Refining/, '#D4AF37'],
    ['combat', /Trixion/, '#F59E0B'],
    ['systems', /Golden Compass/, '#14B8A6'],
    ['contents', /Guardian Frontier/, '#EF4444'],
    ['stronghold', /Stronghold/, '#10B981'],
    ['community', /Guild/, '#8B5CF6'],
    ['currency', /Pheon/, '#EAB308'],
  ];

  const titles = new Set();
  for (const [cat, re, color] of cats) {
    const meta = resolveStaticPreviewMeta(new URL(`${ORIGIN}/game-guide?cat=${cat}`));
    assert.ok(meta, `expected meta for cat=${cat}`);
    assert.match(meta.title, re);
    assert.equal(meta.themeColor, color);
    titles.add(meta.title);
  }
  assert.equal(titles.size, 9);

  assert.equal(
    resolveStaticPreviewMeta(new URL(`${ORIGIN}/game-guide?cat=growth`))?.title,
    resolveStaticPreviewMeta(new URL(`${ORIGIN}/game-guide?cat=progression`))?.title,
  );
  assert.equal(
    resolveStaticPreviewMeta(new URL(`${ORIGIN}/game-guide?cat=invalid-cat`))?.title,
    resolveStaticPreviewMeta(new URL(`${ORIGIN}/game-guide`))?.title,
  );

  const refiningBySlug = resolveStaticPreviewMeta(new URL(`${ORIGIN}/game-guide?page=refining`));
  const refiningByKr = resolveStaticPreviewMeta(new URL(`${ORIGIN}/game-guide?page=${encodeURIComponent('연마')}`));
  assert.match(refiningBySlug.title, /Tinh luyện \(Refining\)/);
  assert.equal(refiningBySlug.themeColor, '#D4AF37');
  assert.equal(refiningByKr.title, refiningBySlug.title);
  assert.equal(refiningByKr.themeColor, '#D4AF37');
});
