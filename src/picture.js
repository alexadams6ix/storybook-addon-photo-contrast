import { domToForeignObjectSvg } from 'modern-screenshot';
import { colour, everything, sourcesOf } from './find.js';
import { loadedFonts } from './fonts.js';
import { load } from './load.js';
import { holdStill, showsPoster } from './video.js';

/**
 * Lets the browser draw one copy of the page several times: as it is, without its words, and with white and with black
 * words. Shadows of letters stay in all of them, because they help to read.
 */

const words = (paint) => `
  *, *::before, *::after { -webkit-text-fill-color: ${paint} !important; -webkit-text-stroke-color: ${paint} !important; text-decoration-color: ${paint} !important; }
  text, tspan, textPath { fill: ${paint} !important; stroke: none !important; }
  .______background-clip--text { background: none !important; }`;

const VERSIONS = { page: '', ground: words('transparent'), white: words('#fff'), black: words('#000') };

const NOTHING = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/** Firefox and Safari give the pictures inside a drawing late: the first tries can be without them. */
const TRIES = /firefox/i.test(navigator.userAgent) || !/chrom/i.test(navigator.userAgent) ? 4 : 1;

const pause = (time) => new Promise((resolve) => { setTimeout(resolve, time); });

/** The colour behind everything, the way a browser takes it from html or body. */
function paper() {
  const found = [document.documentElement, document.body].map((element) => getComputedStyle(element).backgroundColor);
  return found.find((css) => colour(css)[3] > 0) ?? '#fff';
}

/** Where the content of an element begins. */
function inner(element) {
  const { left, top } = element.getBoundingClientRect();
  const { borderLeftWidth, borderTopWidth, paddingLeft, paddingTop } = getComputedStyle(element);
  return { left: left + parseFloat(borderLeftWidth) + parseFloat(paddingLeft), top: top + parseFloat(borderTopWidth) + parseFloat(paddingTop) };
}

/** Another site's video, or a WebGL canvas that has thrown its picture away already. */
function isClosed(element) {
  if (['iframe', 'object', 'embed'].includes(element.localName)) return true;
  if (element.localName !== 'canvas' && (element.localName !== 'video' || showsPoster(element))) return false;
  const canvas = new OffscreenCanvas(8, 8);
  const brush = canvas.getContext('2d');
  try {
    brush.drawImage(element, 0, 0, 8, 8);
    return !brush.getImageData(0, 0, 8, 8).data.some((value) => value > 0);
  } catch {
    return true;
  }
}

/**
 * @param {{left: number, top: number, right: number, bottom: number}} part of the window that is needed
 * @param {(keyof typeof VERSIONS)[]} versions
 * @param {Element[]} pictures that matter for it; the others stay empty, which saves a lot of time in a gallery
 * @returns drawings of that part, and a test whether a picture could be read
 */
export async function photograph(part, versions, pictures) {
  const { body, documentElement } = document;
  // The drawing begins where the content of html does, with the same margin above the body, because the margin of the first
  // element can stick out of it.
  const { left, top } = inner(documentElement);
  const { marginTop, marginLeft } = getComputedStyle(body);
  const wanted = new Set(pictures.flatMap((picture) => [...sourcesOf(picture)]));
  const refused = new Set();
  // The page may have the picture in its cache in a form that scripts must not read, although the server would allow it.
  const fetchFn = async (source) => {
    const address = new URL(source, document.baseURI).href;
    if (!wanted.has(address)) return NOTHING;
    return load(address).catch(() => load(address, { cache: 'reload' })).catch(() => {
      refused.add(address);
      return NOTHING;
    });
  };
  const cssText = await loadedFonts();
  const { stills, release } = holdStill([...everything(documentElement)].filter(({ localName }) => localName === 'video'), NOTHING);
  const svg = await domToForeignObjectSvg(body, {
    font: cssText ? { cssText } : false,
    style: { margin: `${marginTop} 0 0 ${marginLeft}` },
    // The copy gets the one source that the browser has chosen, and must not choose again.
    filter: (node) => node.localName !== 'source' && !node.id?.startsWith?.('storybook-highlights'),
    fetchFn,
    // In milliseconds. The library would wait again for each picture and video, also for those that nobody has asked for yet.
    timeout: 1,
    // Videos keep their shape by default, and images do not.
    onCloneEachNode: (copy) => { if (copy.localName === 'img' && stills.has(copy.src)) copy.style.objectFit = getComputedStyle(stills.get(copy.src)).objectFit; },
    // What ::before and ::after show stands in a style sheet, where the library leaves the addresses as they are.
    onCreateForeignObjectSvg: (drawing) => Promise.all([...drawing.querySelectorAll('style')].map(async (sheet) => {
      const pieces = await Promise.all(sheet.textContent.split(/url\("((?!data:).*?)"\)/).map((piece, i) => (i % 2 ? fetchFn(piece).then((file) => `url("${file}")`) : piece)));
      if (pieces.length > 1) sheet.textContent = pieces.join('');
    })),
  }).finally(release);
  // The body keeps its own size. What sticks out of it needs a larger sheet.
  const width = Math.ceil(Math.max(body.scrollWidth, documentElement.scrollWidth, documentElement.clientWidth));
  const height = Math.ceil(Math.max(body.scrollHeight, documentElement.scrollHeight, documentElement.clientHeight));
  svg.setAttribute('width', width);
  svg.setAttribute('height', height);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  const style = document.createElement('style');
  svg.querySelector('foreignObject').firstElementChild.append(style);
  const behind = paper();
  const drawings = await Promise.all(versions.map((version) => {
    style.textContent = VERSIONS[version];
    return draw(new XMLSerializer().serializeToString(svg), { width, height, x: Math.floor(part.left) - left, y: Math.floor(part.top) - top, part, behind });
  }));
  return {
    ...Object.fromEntries(versions.map((version, i) => [version, drawings[i]])),
    canRead: (picture) => !isClosed(picture) && ![...sourcesOf(picture)].some((address) => refused.has(address)),
  };
}

async function draw(source, { width, height, x, y, part, behind }) {
  const image = new Image(width, height);
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
  await image.decode();
  const canvas = new OffscreenCanvas(Math.ceil(part.right) - Math.floor(part.left), Math.ceil(part.bottom) - Math.floor(part.top));
  const brush = canvas.getContext('2d', { willReadFrequently: true });
  for (let turn = 0; turn < TRIES; turn += 1) {
    if (turn) await pause(60);
    brush.fillStyle = behind;
    brush.fillRect(0, 0, canvas.width, canvas.height);
    brush.drawImage(image, -x, -y, width, height);
  }
  return brush;
}
