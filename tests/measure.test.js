import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contrast, isLarge, judge, places, plainInk, smallestShade } from '../src/measure.js';

const [WIDTH, HEIGHT, SIZE] = [120, 40, 12];

/** A ground from a function that names the grey of each pixel. */
function ground(at) {
  const data = new Uint8ClampedArray(WIDTH * HEIGHT * 4).fill(255);
  for (let i = 0; i < WIDTH * HEIGHT; i += 1) data.fill(at(i % WIDTH, Math.floor(i / WIDTH)), i * 4, i * 4 + 3);
  return { data, width: WIDTH, height: HEIGHT };
}
/** Upright strokes, three pixels wide, one every eight. */
const strokes = (grey, alpha = 1) => ({ part: Float32Array.from({ length: WIDTH * HEIGHT }, (_, i) => ((i % WIDTH) % 8 < 3 ? 1 : 0)), inkAt: () => [grey, grey, grey], alpha });
const verdict = (at, letters, need = 4.5) => judge(places(ground(at), letters, SIZE), need);

test('contrast gives the values WCAG names', () => {
  assert.equal(contrast([0, 0, 0], [255, 255, 255]), 21);
  assert.equal(contrast([10, 20, 30], [10, 20, 30]), 1);
  assert.equal(contrast([0x76, 0x76, 0x76], [255, 255, 255]).toFixed(2), '4.54');
  assert.equal(contrast([0x77, 0x77, 0x77], [255, 255, 255]).toFixed(2), '4.48');
});

test('large words are 24 px, or 18.66 px in bold', () => {
  assert.deepEqual([isLarge(24, 400), isLarge(23, 400), isLarge(19, 700), isLarge(19, 600), isLarge(12, 900)], [true, false, true, false, false]);
});

test('on one flat colour every place gives the plain contrast', () => {
  const { worst, share, passes } = verdict(() => 0x76, strokes(255));
  assert.deepEqual([worst.toFixed(2), share, passes], ['4.54', 0, true]);
});

test('a ground that is bright on one side fails there only', () => {
  const { worst, share, passes } = verdict((x) => (x < 80 ? 20 : 235), strokes(255));
  assert.equal(passes, false);
  assert.ok(worst < 1.3, `${worst}`);
  assert.ok(Math.abs(share - 1 / 3) < 0.08, `${share}`);
});

test('one average over the whole text would have missed it', () => {
  const mean = 255 / 6;
  assert.ok(contrast([255, 255, 255], [mean, mean, mean]) > 4.5);
  assert.equal(verdict((x) => (x < 100 ? 0 : 255), strokes(255)).passes, false);
});

test('a bright speck that is smaller than a letter does not spoil it', () => {
  assert.equal(verdict((x, y) => (x > 40 && x < 44 && y > 18 && y < 22 ? 255 : 0), strokes(255)).passes, true);
});

test('a dark edge around light letters makes them readable on white', () => {
  assert.equal(verdict((x) => (x % 8 < 4 || x % 8 === 7 ? 40 : 255), strokes(255)).passes, true);
  assert.equal(verdict(() => 255, strokes(255)).worst, 1);
});

test('see-through letters count as weaker', () => {
  assert.equal(verdict(() => 0, strokes(255)).worst.toFixed(1), '21.0');
  assert.equal(verdict(() => 0, strokes(255, 0.5)).worst.toFixed(1), '5.3');
});

test('the soft edge of a letter does not change its colour', () => {
  const letters = { part: Float32Array.from({ length: WIDTH * HEIGHT }, (_, i) => [0.3, 1, 1, 0.3][(i % WIDTH) % 8] ?? 0), inkAt: (i) => ([1, 2].includes((i % WIDTH) % 8) ? [255, 255, 255] : [200, 0, 0]), alpha: 1 };
  for (const { ink } of places(ground(() => 0), letters, SIZE)) assert.deepEqual(ink, [255, 255, 255]);
});

test('where the colour of the letters is not known, nothing is measured', () => {
  assert.deepEqual(places(ground(() => 0), { ...strokes(255), inkAt: () => null }, SIZE), []);
});

test('the shade is the smallest that works, and it does work', () => {
  const list = places(ground((x) => x * 2), strokes(255), SIZE);
  const shade = smallestShade(list, 4.5);
  const under = (percent) => judge(list.map((place) => ({ ...place, ground: place.ground.map((value) => value * (1 - percent / 100)) })), 4.5).passes;
  assert.equal(shade.colour, 'black');
  assert.equal(under(shade.percent), true);
  assert.equal(under(shade.percent - 3), false);
});

test('dark letters get a white shade', () => {
  assert.equal(smallestShade(places(ground(() => 90), strokes(20), SIZE), 4.5).colour, 'white');
});

test('grey letters that no shade can save', () => {
  assert.equal(smallestShade(places(ground(() => 128), strokes(128), SIZE), 7), null);
});

test('plain words: white on dark, black on bright, neither on both', () => {
  const on = (at) => plainInk(places(ground(at), strokes(128, 0.4), SIZE), 4.5);
  assert.deepEqual([on(() => 30), on(() => 230), on((x) => (x < 60 ? 0 : 255))], ['white', 'black', null]);
});
