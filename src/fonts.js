import { load } from './load.js';

/**
 * The fonts that the page has loaded, as CSS with the files inside, so that the copy breaks its lines where the page does.
 * A design system often offers twenty fonts, and a story needs two of them.
 */

/** Every @font-face rule of a style sheet, and the address that its files are relative to. */
async function* facesOf(sheet, base = sheet.href ?? document.baseURI) {
  let rules;
  try {
    rules = sheet.cssRules;
  } catch {
    // Scripts must not look into a style sheet from another server, but Google Fonts and others let them fetch it.
    const copy = new CSSStyleSheet();
    copy.replaceSync(await fetch(sheet.href).then((answer) => (answer.ok ? answer.text() : ''), () => ''));
    rules = copy.cssRules;
  }
  for (const rule of rules) {
    if (rule instanceof CSSFontFaceRule) yield { style: rule.style, base };
    else if (rule.styleSheet) yield* facesOf(rule.styleSheet);
    else if (rule.cssRules && !rule.selectorText) yield* facesOf(rule, base);
  }
}

const nameOf = ({ family, style, weight, stretch, unicodeRange }) => [family.replace(/["']/g, ''), style || 'normal', weight || 'normal', stretch || 'normal', unicodeRange || 'U+0-10FFFF'].join('|').toLowerCase();
const nameInCss = (style) => {
  const [family, slant, weight, stretch, unicodeRange] = ['font-family', 'font-style', 'font-weight', 'font-stretch', 'unicode-range'].map((name) => style.getPropertyValue(name));
  return nameOf({ family, style: slant, weight, stretch, unicodeRange });
};

/** Fetched once, because the next story needs the same ones. */
const files = new Map();

async function withFile({ style, base }) {
  const addresses = [...style.getPropertyValue('src').matchAll(/url\("?(.*?)"?\)/g)].map(([, address]) => new URL(address, base).href);
  const address = ['woff2', 'woff', ''].map((type) => addresses.find((at) => at.includes(type))).find(Boolean);
  if (!address) return '';
  if (!files.has(address)) files.set(address, load(address).catch(() => null));
  const file = await files.get(address);
  const others = [...style].filter((name) => name !== 'src').map((name) => `${name}: ${style.getPropertyValue(name)};`).join(' ');
  return file ? `@font-face { ${others} src: url("${file}"); }` : '';
}

export async function loadedFonts() {
  const loaded = new Set([...document.fonts].filter(({ status }) => status === 'loaded').map(nameOf));
  if (!loaded.size) return '';
  const found = [];
  for (const sheet of [...document.styleSheets, ...document.adoptedStyleSheets]) {
    for await (const face of facesOf(sheet)) if (loaded.has(nameInCss(face.style))) found.push(withFile(face));
  }
  return (await Promise.all(found)).join('\n');
}
