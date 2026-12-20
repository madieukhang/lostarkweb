import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateGearConversion,
  convertPieceItemLevel,
  createUniformPreset,
} from '../src/lib/part2Converter.ts';

test('convertPieceItemLevel handles exact prompt boundary cases', () => {
  const b1725 = convertPieceItemLevel(1725);
  assert.equal(b1725.tier, 'T4');
  assert.equal(b1725.quality, 'Epic');
  assert.equal(b1725.refineLevel, 0);
  assert.equal(b1725.newIlvl, 1725);
  assert.equal(b1725.isLeapfrog, false);

  const b1725_5 = convertPieceItemLevel(1725.5);
  assert.equal(b1725_5.tier, 'T4');
  assert.equal(b1725_5.quality, 'Epic');
  assert.equal(b1725_5.refineLevel, 1);
  assert.equal(b1725_5.newIlvl, 1730);
  assert.equal(b1725_5.isLeapfrog, false);

  const b1770 = convertPieceItemLevel(1770);
  assert.equal(b1770.quality, 'Legendary');
  assert.equal(b1770.refineLevel, 4);
  assert.equal(b1770.newIlvl, 1770);
  assert.equal(b1770.isLeapfrog, false);

  const b1771 = convertPieceItemLevel(1771);
  assert.equal(b1771.quality, 'Relic');
  assert.equal(b1771.refineLevel, 2);
  assert.equal(b1771.newIlvl, 1785);
  assert.equal(b1771.isLeapfrog, true);

  const b1796 = convertPieceItemLevel(1796);
  assert.equal(b1796.quality, 'Ancient');
  assert.equal(b1796.refineLevel, 3);
  assert.equal(b1796.newIlvl, 1815);
  assert.equal(b1796.isLeapfrog, true);
});

test('convertPieceItemLevel covers T1-T4 and >1800 Sidereal range', () => {
  const cases = [
    [50, 'T1', 'Base', 0, 50, false, false],
    [100, 'T1', 'Uncommon', 0, 100, false, false],
    [250, 'T1', 'Legendary', 0, 250, false, false],
    [600, 'T2', 'Uncommon', 0, 600, false, false],
    [1000, 'T2', 'Relic', 0, 1000, false, false],
    [1200, 'T3', 'Uncommon', 0, 1200, false, false],
    [1600, 'T3', 'Relic', 0, 1600, false, false],
    [1601, 'T4', 'Uncommon', 0, 1675, false, false],
    [1675, 'T4', 'Uncommon', 0, 1675, false, false],
    [1676, 'T4', 'Uncommon', 1, 1680, false, false],
    [1695, 'T4', 'Uncommon', 4, 1695, false, false],
    [1720, 'T4', 'Rare', 4, 1720, false, false],
    [1745, 'T4', 'Epic', 4, 1745, false, false],
    [1775, 'T4', 'Relic', 2, 1785, true, false],
    [1775.5, 'T4', 'Relic', 3, 1790, true, false],
    [1780, 'T4', 'Relic', 3, 1790, true, false],
    [1785, 'T4', 'Relic', 4, 1795, true, false],
    [1790, 'T4', 'Ancient', 0, 1800, true, false],
    [1795, 'T4', 'Ancient', 2, 1810, true, false],
    [1800, 'T4', 'Ancient', 3, 1815, true, false],
    [1830, 'T4', 'Ancient', 3, 1815, true, true],
  ];

  for (const [input, tier, quality, refine, expected, leap, sidereal] of cases) {
    const res = convertPieceItemLevel(input);
    assert.equal(res.tier, tier, `tier for ${input}`);
    assert.equal(res.quality, quality, `quality for ${input}`);
    assert.equal(res.refineLevel, refine, `refine for ${input}`);
    assert.equal(res.newIlvl, expected, `newIlvl for ${input}`);
    assert.equal(res.isLeapfrog, leap, `isLeapfrog for ${input}`);
    assert.equal(res.isSiderealRange, sidereal, `isSiderealRange for ${input}`);
  }
});

test('calculateGearConversion replicates 6 pieces into 16 slots accurately', () => {
  const result = calculateGearConversion({
    weapon: 1795, // 6 slots -> 1810
    helmet: 1770, // 2 slots -> 1770
    shoulders: 1770, // 2 slots -> 1770
    chestpiece: 1770, // 2 slots -> 1770
    pants: 1770, // 2 slots -> 1770
    gloves: 1770, // 2 slots -> 1770
  });

  assert.equal(result.slots.length, 16);
  assert.equal(result.leftSlots.length, 8);
  assert.equal(result.rightSlots.length, 8);
  assert.equal(result.slots.filter((s) => s.sourceKey === 'weapon').length, 6);
  assert.equal(result.leapfrogSlotCount, 6);
  assert.equal(result.hasLeapfrog, true);
  // (6 * 1810 + 10 * 1770) / 16 = 28560 / 16 = 1785
  assert.equal(result.newAvg, 1785);
  assert.equal(result.highestCharnier?.name, 'Hard');
  assert.equal(result.nextCharnier?.name, 'Master');
  assert.equal(result.nextCharnier?.gap, 5);
});

test('calculateGearConversion reports Charnier difficulty unlocks correctly', () => {
  const low = calculateGearConversion(createUniformPreset(1735));
  assert.equal(low.highestCharnier, null);
  assert.equal(low.nextCharnier?.name, 'Normal');

  const normal = calculateGearConversion(createUniformPreset(1740));
  assert.equal(normal.highestCharnier?.name, 'Normal');

  const hard = calculateGearConversion(createUniformPreset(1765));
  assert.equal(hard.highestCharnier?.name, 'Hard');

  const master = calculateGearConversion(createUniformPreset(1776)); // -> 1790
  assert.equal(master.newAvg, 1790);
  assert.equal(master.highestCharnier?.name, 'Master');

  const nightmare = calculateGearConversion(createUniformPreset(1796)); // -> 1815
  assert.equal(nightmare.newAvg, 1815);
  assert.equal(nightmare.highestCharnier?.name, 'Nightmare');
  assert.equal(nightmare.nextCharnier, null);
});
