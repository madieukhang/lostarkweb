import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { build } from 'esbuild';

const GUIDE_DATA_DIR = path.resolve('src/data/gameGuide');
const HANGUL_RE = /[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]/;
const HTML_ENTITY_RE = /&(?:nbsp|amp|lt|gt|quot|rarr|larr|#\d+);/i;

async function loadManifest() {
  const result = await build({
    entryPoints: ['src/data/gameGuideManifest.ts'],
    bundle: true,
    format: 'esm',
    write: false,
    external: ['./gameGuide/*.json', './gameGuideOverlays/*.json'],
  });
  const code = result.outputFiles[0].text;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
  return import(dataUrl);
}

test('gameGuideManifest lists 9 categories, 71 pages, and resolves English & Korean slugs', async () => {
  const { GAME_GUIDE_CATEGORIES, GAME_GUIDE_PAGES_META, resolveGameGuideLocation } =
    await loadManifest();

  assert.equal(GAME_GUIDE_CATEGORIES.length, 9);
  assert.equal(GAME_GUIDE_PAGES_META.length, 71);

  assert.deepEqual(resolveGameGuideLocation(null, null), {
    catId: 'part2',
    pageSlug: 'changes-summary',
  });
  assert.deepEqual(resolveGameGuideLocation(null, 'refining'), {
    catId: 'progression',
    pageSlug: 'refining',
  });
  assert.deepEqual(resolveGameGuideLocation(null, '연마'), {
    catId: 'progression',
    pageSlug: 'refining',
  });
  assert.deepEqual(resolveGameGuideLocation('growth', null), {
    catId: 'progression',
    pageSlug: 'growth-management',
  });
});

test('all 9 GameGuide category JSON files are valid, complete (71 pages), Hangul-free, with valid CDN images', async () => {
  const { GAME_GUIDE_CATEGORIES, GAME_GUIDE_PAGES_META } = await loadManifest();

  let totalPages = 0;
  let totalImages = 0;
  const seenSlugs = new Set();

  for (const catMeta of GAME_GUIDE_CATEGORIES) {
    const filePath = path.join(GUIDE_DATA_DIR, `${catMeta.id}.json`);
    assert.ok(fs.existsSync(filePath), `missing category json ${filePath}`);
    const rawCatStr = fs.readFileSync(filePath, 'utf8');
    assert.equal(HTML_ENTITY_RE.test(rawCatStr), false, `leftover HTML entity in ${catMeta.id}.json`);
    const data = JSON.parse(rawCatStr);

    assert.equal(data.id, catMeta.id);
    assert.equal(data.pages.length, catMeta.pageCount);

    for (const pg of data.pages) {
      totalPages++;
      assert.equal(seenSlugs.has(pg.slug), false, `duplicate slug ${pg.slug}`);
      seenSlugs.add(pg.slug);
      assert.ok(pg.title && pg.title.trim().length > 0, `empty title on ${pg.slug}`);
      assert.equal(HANGUL_RE.test(pg.title), false, `Hangul in title of ${pg.slug}: ${pg.title}`);
      assert.ok(pg.sourceUrl.startsWith('https://lostark.game.onstove.com/GameGuide/Pages/'));
      assert.ok(Array.isArray(pg.blocks) && pg.blocks.length > 0, `empty blocks on ${pg.slug}`);

      const checkList = (items) => {
        for (const it of items) {
          if (it.text) {
            assert.equal(
              HANGUL_RE.test(it.text),
              false,
              `Hangul in list item on ${pg.slug}: ${it.text.slice(0, 60)}`,
            );
          }
          if (it.subItems) checkList(it.subItems);
        }
      };

      for (const b of pg.blocks) {
        if (b.type === 'image') {
          totalImages++;
          assert.ok(b.src.startsWith('https://cdn-lostark.game.onstove.com/'), `bad img ${b.src}`);
        } else if (b.type === 'heading' || b.type === 'p' || b.type === 'note') {
          assert.equal(
            HANGUL_RE.test(b.text),
            false,
            `Hangul in ${b.type} on ${pg.slug}: ${b.text.slice(0, 60)}`,
          );
        } else if (b.type === 'list') {
          checkList(b.items);
        } else if (b.type === 'table') {
          for (const row of b.rows) {
            for (const cell of row) {
              if (cell.text) {
                assert.equal(
                  HANGUL_RE.test(cell.text),
                  false,
                  `Hangul in table cell on ${pg.slug}: ${cell.text.slice(0, 60)}`,
                );
              }
            }
          }
        }
      }
    }
  }

  assert.equal(totalPages, 71);
  assert.equal(seenSlugs.size, GAME_GUIDE_PAGES_META.length);
  assert.ok(totalImages >= 600, `expected >= 600 CDN images, got ${totalImages}`);
});

test('gameGuideOverlays/*.json have valid EN overlays for all 9 categories with 0 Hangul', () => {
  const overlayDir = path.resolve('src/data/gameGuideOverlays');
  const expectedCats = [
    ['part2', 2],
    ['basics', 55],
    ['progression', 55],
    ['combat', 50],
    ['systems', 110],
    ['contents', 100],
    ['stronghold', 90],
    ['community', 45],
    ['currency', 18],
  ];

  let totalImages = 0;
  let totalBoxes = 0;

  for (const [catId, minImages] of expectedCats) {
    const overlayPath = path.join(overlayDir, `${catId}.json`);
    assert.ok(fs.existsSync(overlayPath), `missing overlay file ${overlayPath}`);
    const overlays = JSON.parse(fs.readFileSync(overlayPath, 'utf8'));
    const entries = Object.entries(overlays);
    assert.ok(
      entries.length >= minImages,
      `${catId}: expected >= ${minImages} overlaid images, got ${entries.length}`,
    );

    for (const [url, entry] of entries) {
      assert.ok(url.startsWith('https://cdn-lostark.game.onstove.com/'), `bad overlay url ${url}`);
      assert.ok(Array.isArray(entry.dims) && entry.dims.length === 2);
      const [w, h] = entry.dims;
      assert.ok(w > 0 && h > 0);
      assert.ok(Array.isArray(entry.boxes) && entry.boxes.length > 0);
      for (const box of entry.boxes) {
        assert.equal(box.length, 5);
        const [x, y, bw, bh, text] = box;
        assert.ok(x >= 0 && y >= 0 && bw > 0 && bh > 0 && x + bw <= w + 1 && y + bh <= h + 1);
        assert.ok(typeof text === 'string' && text.trim().length > 0);
        assert.equal(HANGUL_RE.test(text), false, `Hangul in ${catId} overlay box: ${text}`);
        totalBoxes++;
      }
      totalImages++;
    }
  }

  assert.ok(totalImages >= 550, `expected >= 550 total overlaid images, got ${totalImages}`);
  assert.ok(totalBoxes >= 8000, `expected >= 8000 total overlay labels, got ${totalBoxes}`);
});
