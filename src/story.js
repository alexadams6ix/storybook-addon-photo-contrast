import { above, colour, everything, wordsOnPictures } from './find.js';
import { isLarge, judge, places, plainInk, smallestShade } from './measure.js';
import { photograph } from './picture.js';

const within = (time, promises) => Promise.race([Promise.allSettled(promises), new Promise((resolve) => { setTimeout(resolve, time); })]);

/** For a picture that is still on its way. The browser leaves a lazy one below the window alone, so nobody waits for that. */
function arrival(element) {
  const { top, bottom } = element.getBoundingClientRect();
  if (element.localName === 'img' && !element.complete && (element.loading !== 'lazy' || (top < innerHeight && bottom > 0))) return element.decode();
  if (element.localName === 'video' && element.autoplay && element.readyState < 2) return new Promise((resolve) => { element.addEventListener('loadeddata', resolve, { once: true }); });
  return null;
}

/** Until the pictures have arrived, the fonts are there, and what fades in has done so. */
async function settle() {
  await within(8000, [...everything(document.documentElement)].map(arrival));
  const running = document.getAnimations().filter(({ effect }) => Number.isFinite(effect?.getComputedTiming().endTime));
  await within(1500, [document.fonts.ready, ...running.map(({ finished }) => finished)]);
}

/** Never rounded up: 4.496 is not 4.5. */
const down = (ratio) => Math.floor(ratio * 100 + 1e-6) / 100;

/** The colour of the words is not the one in their style, but only to be seen in the drawing. */
const isMixed = (element) => getComputedStyle(element).backgroundClip.includes('text') || [...above(element)].some((at) => {
  const { mixBlendMode, filter, opacity } = getComputedStyle(at);
  return mixBlendMode !== 'normal' || filter !== 'none' || opacity !== '1';
});

/**
 * Measures every text that stands on a picture, in its worst spot.
 *
 * @param {{level?: 'AA' | 'AAA', ignore?: string}} [options]
 * @returns {Promise<object[]>} the worst first
 */
export async function measureStory({ level = 'AA', ignore } = {}) {
  await settle();
  const found = wordsOnPictures(ignore).map((text) => ({ ...text, mixed: isMixed(text.element) }));
  if (!found.length) return [];
  const lines = found.flatMap((text) => text.lines);
  const part = {
    left: Math.min(...lines.map(({ left }) => left)), top: Math.min(...lines.map(({ top }) => top)),
    right: Math.max(...lines.map(({ right }) => right)), bottom: Math.max(...lines.map(({ bottom }) => bottom)),
  };
  const versions = ['ground', 'white', 'black', ...(found.some(({ mixed }) => mixed) ? ['page'] : [])];
  const drawings = await photograph(part, versions, [...new Set(found.flatMap(({ touching }) => touching))]);
  return found.map((text) => measure(text, drawings, part, level)).filter(Boolean).sort((a, b) => (a.ratio ?? 0) / a.needed - (b.ratio ?? 0) / b.needed);
}

function measure({ element, lines, under, words, selector, mixed }, { canRead, ...drawings }, part, level) {
  const style = getComputedStyle(element);
  const size = parseFloat(style.fontSize);
  const [large, small] = { AA: [3, 4.5], AAA: [4.5, 7] }[level];
  const need = isLarge(size, Number(style.fontWeight)) ? large : small;

  const x = Math.floor(Math.min(...lines.map(({ left }) => left)) - Math.floor(part.left));
  const y = Math.floor(Math.min(...lines.map(({ top }) => top)) - Math.floor(part.top));
  const width = Math.ceil(Math.max(...lines.map(({ right }) => right)) - Math.floor(part.left)) - x;
  const height = Math.ceil(Math.max(...lines.map(({ bottom }) => bottom)) - Math.floor(part.top)) - y;
  const { ground, white, black, page } = Object.fromEntries(Object.entries(drawings).map(([name, brush]) => [name, brush.getImageData(x, y, width, height)]));

  const own = (at) => {
    const [px, py] = [at % width + x + Math.floor(part.left), Math.floor(at / width) + y + Math.floor(part.top)];
    return lines.some(({ left, right, top, bottom }) => px >= left - 1 && px <= right && py >= top - 1 && py <= bottom);
  };
  const letters = lettersOf({ ground, white, black, page, own }, size, mixed ? null : colour(element instanceof SVGElement ? style.fill : style.webkitTextFillColor));
  // Hidden, covered, or scrolled away.
  if (!letters) return null;
  const result = { selector, words, size: Math.round(size * 10) / 10, needed: need };
  if (!under.every(canRead)) return { ...result, ratio: null, passes: false, locked: true };
  const list = places(ground, letters, size);
  const { worst, share, passes } = judge(list, need);
  return { ...result, ratio: down(worst), passes, share: Math.round(share * 100), ...(passes ? {} : { ink: plainInk(list, need), shade: smallestShade(list, need) }) };
}

/**
 * Where black words and white ones give a different page, there are letters, and the difference says how much of a pixel
 * they fill. That holds on any ground, and words that nobody sees leave none.
 *
 * @param {number[] | null} ink [red, green, blue, alpha] of the words, or null to read it from the page
 */
function lettersOf({ ground, white, black, page, own }, size, ink) {
  const part = new Float32Array(ground.width * ground.height);
  let fullest = 0;
  for (let i = 0; i < part.length; i += 1) {
    const at = i * 4;
    const difference = Math.max(...[0, 1, 2].map((c) => Math.abs(white.data[at + c] - black.data[at + c])));
    if (difference < 8 || !own(i)) continue;
    part[i] = difference;
    fullest = Math.max(fullest, difference);
  }
  if (fullest < 24) return null;
  for (let i = 0; i < part.length; i += 1) part[i] /= fullest;
  return ink ? { part, inkAt: () => ink, alpha: ink[3] / 255 } : { part, inkAt: inkFrom(page, ground, part, Math.max(2, Math.round(size / 3))), alpha: 1 };
}

/**
 * Words that a filter, a blend or a picture inside them has coloured. The colour shows only where they fill a pixel, which
 * thin letters do here and there. So each square takes it from the fullest pixel close by.
 */
function inkFrom(page, ground, part, side) {
  const cols = Math.ceil(page.width / side);
  const squareOf = (i) => Math.floor(i / page.width / side) * cols + Math.floor((i % page.width) / side);
  const best = new Map();
  part.forEach((value, i) => { if (value > (part[best.get(squareOf(i))] ?? 0)) best.set(squareOf(i), i); });
  const inks = new Map([...best.keys()].map((square) => {
    const close = [-1, 0, 1].flatMap((row) => [-1, 0, 1].map((col) => best.get(square + row * cols + col))).filter((i) => i !== undefined);
    const i = close.reduce((a, b) => (part[b] > part[a] ? b : a));
    return [square, part[i] < 0.9 ? null : [0, 1, 2].map((c) => ground.data[i * 4 + c] + (page.data[i * 4 + c] - ground.data[i * 4 + c]) / part[i])];
  }));
  return (i) => inks.get(squareOf(i)) ?? null;
}
