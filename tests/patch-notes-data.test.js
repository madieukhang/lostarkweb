import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { build } from 'esbuild';

const PUBLIC_PATCH_DIR = path.resolve('public/patch-notes');
const BALANCE_JSON_PATH = path.resolve('src/data/patchNotesBalance.json');

async function loadPatchNotesData() {
  const result = await build({
    entryPoints: ['src/data/patchNotesData.ts'],
    bundle: true,
    format: 'esm',
    write: false,
  });
  const code = result.outputFiles[0].text;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
  return import(dataUrl);
}

test('patchNotesData contains 7 groups, 45 articles, valid tables, and 129 VI captions', async () => {
  const { PATCH_NOTES_GROUPS, PATCH_NOTES_NAV_VIEWS, PATCH_NOTES_CAPS_VI, parseArticleBlocks } =
    await loadPatchNotesData();

  assert.equal(PATCH_NOTES_GROUPS.length, 7);
  assert.equal(PATCH_NOTES_NAV_VIEWS.length, 7);

  const allArticles = PATCH_NOTES_GROUPS.flatMap((g) => g.articles);
  assert.equal(allArticles.length, 45);
  assert.equal(Object.keys(PATCH_NOTES_CAPS_VI).length, 129);

  for (const art of allArticles) {
    assert.ok(art.title && art.title.trim().length > 0, `article ${art.id} missing VI title`);
    assert.ok(Array.isArray(art.body) && art.body.length > 0, `article ${art.id} empty body`);

    // Check table marker pairing (!Header ... .)
    let inTable = false;
    for (const line of art.body) {
      if (line === '.') {
        assert.equal(inTable, true, `unexpected '.' in article ${art.id}`);
        inTable = false;
      } else if (line.startsWith('!')) {
        assert.equal(inTable, false, `nested '!' table in article ${art.id}`);
        inTable = true;
      }
    }
    assert.equal(inTable, false, `unclosed table in article ${art.id}`);

    const blocks = parseArticleBlocks(art.body);
    assert.ok(blocks.length > 0, `article ${art.id} parsed 0 blocks`);
    for (const block of blocks) {
      if (block.type === 'table') {
        assert.ok(block.headers.length >= 2, `article ${art.id} table has < 2 headers`);
        for (const row of block.rows) {
          assert.equal(
            row.length,
            block.headers.length,
            `article ${art.id} table row col mismatch: ${row.join('|')}`,
          );
        }
      }
    }
  }
});

test('patchNotesBalance.json has 30 classes, 745 rows, zero base64, and all referenced WebP files exist', () => {
  const raw = fs.readFileSync(BALANCE_JSON_PATH, 'utf8');
  assert.equal(raw.includes('data:image/'), false, 'balance JSON must not embed base64 images');

  const data = JSON.parse(raw);
  assert.equal(data.classes.length, 30);
  const totalRows = data.classes.reduce((sum, cls) => sum + cls.rows.length, 0);
  assert.equal(totalRows, 745);
  assert.equal(data.dims.length, 342);
  assert.equal(data.ov.length, 342);
  assert.equal(data.capsEn.length, 342);

  const assertFileExists = (relWebPath) => {
    const fileName = relWebPath.replace(/^\/patch-notes\//, '');
    const fullPath = path.join(PUBLIC_PATCH_DIR, fileName);
    assert.ok(fs.existsSync(fullPath), `missing asset ${fullPath}`);
    assert.ok(fs.statSync(fullPath).size > 0, `empty asset ${fullPath}`);
  };

  assertFileExists('/patch-notes/hero.webp');

  for (const bannerPath of Object.values(data.banners)) {
    assertFileExists(bannerPath);
  }

  for (const groupSets of Object.values(data.places)) {
    for (const imgSet of groupSets) {
      for (const idx of imgSet) {
        assertFileExists(`/patch-notes/img-${idx}.webp`);
      }
    }
  }

  for (const cls of data.classes) {
    if (cls.art) assertFileExists(cls.art);
    for (const row of cls.rows) {
      if (row[0]) assertFileExists(`/patch-notes/img-${row[0]}.webp`);
    }
  }
});
