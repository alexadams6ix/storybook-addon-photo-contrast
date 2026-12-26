/** Opens the built Storybook in a real browser: BROWSER=chromium|firefox|webkit, SITE=folder of the build. */
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import playwright from 'playwright';
import expected from './expected.js';
import { reportOf } from './report.js';
import { serve } from './serve.js';

const { BROWSER = 'chromium', SITE = 'site' } = process.env;
const HOME = 'http://localhost:8813';

let servers, browser;
before(async () => {
  servers = await Promise.all([8813, 8814].map((port) => serve(SITE, port)));
  browser = await playwright[BROWSER].launch();
});
after(async () => {
  await browser?.close();
  servers?.forEach((server) => server.close());
});

describe(`cases in ${BROWSER}`, () => {
  for (const [name, [status, texts]] of Object.entries(expected)) {
    test(name, async () => {
      const report = await reportOf(browser, HOME, `cases--${name}`);
      if (status === null) return assert.equal(report, undefined);
      assert.equal(report.result.error, undefined);
      assert.deepEqual(report.result.texts.map(({ words }) => words).sort(), texts.map(([words]) => words).sort());
      for (const [words, contrast] of texts) {
        const { ratio } = report.result.texts.find((text) => text.words === words);
        if (Array.isArray(contrast)) assert.ok(ratio >= contrast[0] && ratio <= contrast[1], `${words}: ${ratio}, not between ${contrast.join(' and ')}`);
        else assert.equal(ratio, contrast, words);
      }
      return assert.equal(report.status, status);
    });
  }
});

describe(`panel in ${BROWSER}`, () => {
  test('lists the weak texts, shows their place, and measures again', async () => {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
    const errors = [];
    page.on('pageerror', ({ message }) => errors.push(message));
    await page.goto(`${HOME}/?path=/story/examples-hero--white-on-bright-water&addonPanel=photo-contrast/panel`);
    await page.getByText('2 of 2 texts on pictures cannot be read everywhere').waitFor();
    const story = page.frameLocator('#storybook-preview-iframe');

    await page.getByRole('button', { name: /A week by the water/ }).click();
    await story.locator('#storybook-highlights-root [data-highlight-dimensions]').first().waitFor({ state: 'attached' });

    await story.locator('section').evaluate((section) => { section.style.background = '#fff linear-gradient(#000, #000)'; });
    await page.getByRole('button', { name: 'Measure again' }).click();
    await page.getByText('2 texts on pictures, readable everywhere').waitFor();
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('says so when a story has no words on pictures', async () => {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
    await page.goto(`${HOME}/?path=/story/cases--picture-beside&addonPanel=photo-contrast/panel`);
    await page.getByText('No words on pictures here').waitFor();
    await page.close();
  });
});
