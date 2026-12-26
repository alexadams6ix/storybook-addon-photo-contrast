/**
 * Finds the words of a page that stand on a picture: a photo, a video, a canvas, a drawing or a gradient. What stands on
 * one solid colour is left out, because Storybook's own accessibility addon judges it well. Whether the words can be seen
 * at all is not decided here but in the drawing.
 */

const PICTURES = new Set(['img', 'video', 'canvas', 'svg', 'image', 'object', 'embed', 'iframe']);
const PAINTED = /(url|gradient|image-set|image|cross-fade|paint|element)\(/;

/** Controls that are switched off need no contrast (WCAG 2.2, success criterion 1.4.3). */
const OFF = ':disabled, [aria-disabled="true"], [inert]';

/** One step up the way the page is drawn, through slots and shadow roots. */
const up = (node) => node.assignedSlot ?? node.parentElement ?? node.getRootNode().host ?? null;

export function* above(node) {
  for (let at = node; at; at = up(at)) yield at;
}

const isInside = (outer, node) => [...above(node)].includes(outer);

const cut = (a, b) => ({ left: Math.max(a.left, b.left), top: Math.max(a.top, b.top), right: Math.min(a.right, b.right), bottom: Math.min(a.bottom, b.bottom) });
/** An icon beside a word may touch it by a hair, and does not lie under it. */
const isThere = ({ left, top, right, bottom }) => right - left > 1.5 && bottom - top > 1.5;
const touch = (a, b) => isThere(cut(a, b));
const covers = (outer, line) => outer.left <= line.left + 1 && outer.top <= line.top + 1 && outer.right >= line.right - 1 && outer.bottom >= line.bottom - 1;

/** What is positioned inside an element with one of these hangs on it. */
const HOLDS = ['transform', 'translate', 'rotate', 'scale', 'perspective', 'filter', 'backdropFilter'];

/** The part of a line or a picture that no box around it cuts off. */
function visible(whole, element) {
  let rect = whole;
  let loose = null;
  for (const at of above(element)) {
    if (at === document.body || at === document.documentElement) break;
    const style = getComputedStyle(at);
    const { position, overflowX, overflowY, display } = style;
    if (HOLDS.some((name) => style[name] !== 'none') || (loose === 'absolute' && position !== 'static')) loose = null;
    if (!loose && !['inline', 'contents'].includes(display) && (overflowX !== 'visible' || overflowY !== 'visible')) rect = cut(rect, at.getBoundingClientRect());
    if (position === 'absolute' || position === 'fixed') loose = position;
  }
  return rect;
}

/** Every element that is drawn, also in open shadow roots, but not the marks that Storybook lays over a story. */
export function* everything(root) {
  for (const element of root.children) {
    if (element.id.startsWith?.('storybook-highlights') || getComputedStyle(element).display === 'none') continue;
    yield element;
    if (element.shadowRoot) yield* everything(element.shadowRoot);
    yield* everything(element);
  }
}

/** What an element paints with, besides colours: its own background, and those of ::before and ::after. */
function* paintOf(element) {
  const { backgroundImage, backgroundClip } = getComputedStyle(element);
  if (!backgroundClip.includes('text')) yield backgroundImage;
  for (const part of ['::before', '::after']) {
    const style = getComputedStyle(element, part);
    if (style.content !== 'none' && style.content !== 'normal') yield `${style.backgroundImage} ${style.content}`;
  }
}

const isPicture = (element) => PICTURES.has(element.localName) || [...paintOf(element)].some((paint) => PAINTED.test(paint));

/** The addresses an element takes its picture from. */
export function* sourcesOf(element) {
  // An image that the browser has not begun to load names no currentSrc.
  const source = element.currentSrc || (element.localName === 'img' && element.src) || element.href?.baseVal;
  for (const address of [source, element.poster]) if (address) yield new URL(address, document.baseURI).href;
  for (const paint of paintOf(element)) for (const [, address] of paint.matchAll(/url\("?(.*?)"?\)/g)) yield new URL(address, document.baseURI).href;
}

let brush;
/** Any CSS colour as [red, green, blue, alpha], 0 to 255. */
export function colour(css) {
  if (!brush) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    brush = canvas.getContext('2d', { willReadFrequently: true });
  }
  brush.clearRect(0, 0, 1, 1);
  brush.fillStyle = css;
  brush.fillRect(0, 0, 1, 1);
  return [...brush.getImageData(0, 0, 1, 1).data];
}

/** What stands behind a solid sheet does not count, unless that sheet has a picture itself. */
function onlyUnder(element, lines, touching) {
  const floor = [...above(element)].find((at) => {
    const { backgroundColor, opacity } = getComputedStyle(at);
    if (opacity !== '1' || colour(backgroundColor)[3] < 255) return false;
    const rect = at.getBoundingClientRect();
    return lines.every((line) => covers(rect, line));
  });
  return touching.filter((picture) => (!floor || isInside(floor, picture)) && (picture.localName !== 'svg' || !isInside(picture, element)));
}

/** A selector that leads to the element, or to the custom element it is hidden in. */
function selectorOf(element) {
  let at = element;
  while (at.getRootNode() instanceof ShadowRoot) at = at.getRootNode().host;
  const steps = [];
  for (; at && at !== document.body; at = at.parentElement) {
    const id = at.id && `#${CSS.escape(at.id)}`;
    if (id && document.querySelectorAll(id).length === 1) return [id, ...steps].join(' > ');
    const twins = [...at.parentElement.children].filter(({ localName }) => localName === at.localName);
    steps.unshift(CSS.escape(at.localName) + (twins.length > 1 ? `:nth-of-type(${twins.indexOf(at) + 1})` : ''));
  }
  return ['body', ...steps].join(' > ');
}

/**
 * @returns the elements whose own words stand on pictures: `lines` are the boxes of their lines in the window, `touching`
 * all pictures that these lines meet, and `under` those of them that the words stand on
 */
export function wordsOnPictures(ignore) {
  const elements = [...everything(document.documentElement)];
  const pictures = elements.filter(isPicture).map((element) => ({ element, rect: visible(element.getBoundingClientRect(), element) })).filter(({ rect }) => isThere(rect));
  if (!pictures.length) return [];
  // An open dialog switches the page behind it off.
  const dialog = elements.filter((element) => element.matches(':modal, [aria-modal="true"]') && element.checkVisibility({ opacityProperty: true, visibilityProperty: true })).at(-1);
  const found = [];
  for (const element of dialog ? everything({ children: [dialog] }) : elements) {
    const own = [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE && node.data.trim());
    if (!own.length || PICTURES.has(element.localName)) continue;
    if ([...above(element)].some((at) => at.matches(OFF) || (ignore && at.matches(ignore)))) continue;
    const range = document.createRange();
    const lines = own.flatMap((node) => {
      range.selectNodeContents(node);
      return [...range.getClientRects()].map((line) => visible(line, element)).filter(isThere);
    });
    const touching = pictures.filter(({ rect }) => lines.some((line) => touch(line, rect))).map((picture) => picture.element);
    const under = touching.length ? onlyUnder(element, lines, touching) : [];
    if (under.length) found.push({ element, lines, touching, under, words: own.map(({ data }) => data.trim()).join(' ').replace(/\s+/g, ' ').slice(0, 120), selector: selectorOf(element) });
  }
  return found;
}
