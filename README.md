# Photo Contrast for Storybook

Finds words on photos, gradients and videos that cannot be read.

![A Storybook with white words on a bright photo. The panel below says that both texts fail, at 1.4 to 1 and 1.26 to 1, and what would be enough.](https://raw.githubusercontent.com/alexadams6ix/storybook-addon-photo-contrast/main/pictures/panel.jpg)

Storybook's own accessibility addon checks the contrast of words that stand on one colour. Words on a photo it lists as
"inconclusive", because there is no single colour to compare them with. This addon measures those: it goes through every line
letter by letter, and tells you the contrast (WCAG 2.2, criterion 1.4.3) in the worst spot.

**[Try it in the demo Storybook](https://alexadams6ix.github.io/storybook-addon-photo-contrast/?path=/story/examples-hero--white-on-bright-water)**

## Install

```sh
npx storybook add storybook-addon-photo-contrast
```

Or by hand:

```sh
npm install --save-dev storybook-addon-photo-contrast
```

```js
// .storybook/main.js
export default {
  addons: ['storybook-addon-photo-contrast'],
};
```

It works with Storybook 9, 10 and 11. React, Preact, Vue, Svelte, web components and plain HTML are tested, with Vite and
with Webpack. The addon looks at the finished page, so other frameworks should work the same way.

## The panel

**Photo contrast** lists the texts of a story that stand on a picture, the worst first. For each one you see

- its contrast in the worst spot, and the contrast it needs,
- how many of its letters are too weak,
- what would be enough: black or white words, or how strong a shade behind them.

Click a line and the story shows the place. After you have opened a menu or moved something by hand, press **Measure again**.

## In test runs

Each story that Storybook tests, with the Vitest addon for example, is measured too. Say what a weak text should do:

```js
// .storybook/preview.js, or the parameters of a single story
export default {
  parameters: {
    photoContrast: { test: 'error' },
  },
};
```

```
"A week by the water" has a contrast of 1.26 in its worst spot and needs 3
```

| Parameter | Default | What it does |
| --- | --- | --- |
| `test` | `'todo'` | `'todo'` gives a warning, `'error'` lets the test fail, `'off'` does not measure |
| `level` | `'AA'` | `'AA'` asks for 4.5, or 3 for large words (24 px, or 18.66 px in bold). `'AAA'` asks for 7 and 4.5 |
| `ignore` | none | A CSS selector for texts to leave out, `'.logo'` for example. WCAG makes an exception for brand names |
| `disable` | `false` | Leaves out the story and its panel |

From Storybook 10.3 on, the Vitest addon finds this one by itself. In an older version, name it in your setup file:

```js
// .storybook/vitest.setup.js
import { setProjectAnnotations } from '@storybook/react-vite'; // your framework
import * as photoContrast from 'storybook-addon-photo-contrast/preview';
import * as preview from './preview';

setProjectAnnotations([photoContrast, preview]);
```

## How it measures

1. Once the pictures and fonts have arrived, the browser draws a copy of the story three times: without its words, with white
   words and with black words. Where white and black give a different pixel, there is a letter that people can see. Words that
   are hidden, covered or scrolled away leave no difference, so they are not reported.
2. It goes through each line with a window the size of one letter. In every spot it compares the colour of the letters with the
   average of what lies right under and beside them.
3. The weakest spot counts. An average over the whole text would hide it: white words that run from a dark wall into a bright
   sky are readable on average, and unreadable at their end.

A dark shadow around white letters belongs to the ground, so it helps. Letters that are see-through take on some of the ground. A
story without words on pictures takes a few milliseconds, most others well under a second.

Left out on purpose: words on one solid colour (the accessibility addon judges those), controls that are switched off, and the
page behind an open dialog.

## What it does not do

- It judges one moment. A video or a slideshow can show a brighter picture a second later.
- A picture from another server can only be measured if that server lets pages read it (`Access-Control-Allow-Origin`), and a
  WebGL canvas only with `preserveDrawingBuffer`. Without that the panel says "Unknown" and does not guess.
- A font whose style sheet comes from a server that does not let pages read it is replaced by another one, so lines can break
  elsewhere. Google Fonts and the large CDNs allow it.
- It does not read words inside a picture, in form fields, in `::before` and `::after`, or in closed shadow roots.
- Enough contrast does not make a busy photo calm. If a text passes and still tires you, trust your eyes.

## Who makes this

The [imagera.ai Team](https://imagera.ai/). We put a lot of words on pictures. The code was written with AI assistance (Claude
Code), and its results are compared with values worked out by hand in Chromium, Firefox and WebKit. The photos in the demo are
frames of [short films made with Imagera](https://imagera.ai/longform).

[MIT](LICENSE)
