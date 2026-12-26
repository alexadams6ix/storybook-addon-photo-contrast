import { domToForeignObjectSvg } from 'modern-screenshot';
import { colour, sourcesOf } from './find.js';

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

async function load(address, options) {
  const answer = await fetch(address, options);
  if (!answer.ok) throw new Error(answer.statusText);
  const blob = await answer.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** The colour behind everything, the way a browser takes it from html or body. */
function paper() {
  const found = [document.documentElement, document.body].map((element) => getComputedStyle(element).backgroundColor);
  return found.find((css) => colour(css)[3] > 0) ?? '#fff';
}

/** Another site's video, or a WebGL canvas that has thrown its picture away already. */
function isClosed(element) {
  if (['iframe', 'object', 'embed'].includes(element.localName)) return true;
  if (element.localName !== 'canvas' && !(element.localName === 'video' && element.readyState > 1)) return false;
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
  const { left, top } = body.getBoundingClientRect();
  const wanted = new Set(pictures.flatMap((picture) => [...sourcesOf(picture)]));
  const refused = new Set();
  const svg = await domToForeignObjectSvg(body, {
    // Inside the drawing a body would get the margin back that browsers give it by default.
    style: { margin: '0' },
    // The copy gets the one source that the browser has chosen, and must not choose again.
    filter: (node) => node.localName !== 'source' && !node.id?.startsWith?.('storybook-highlights'),
    timeout: 10_000,
    // The page may have the picture in its cache in a form that scripts must not read, although the server would allow it.
    fetchFn: async (source) => {
      const address = new URL(source, document.baseURI).href;
      if (!wanted.has(address)) return NOTHING;
      return load(address).catch(() => load(address, { cache: 'reload' })).catch(() => {
        refused.add(address);
        return NOTHING;
      });
    },
  });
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
