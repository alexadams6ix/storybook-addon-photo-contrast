/** Opens one story, and gives back what the addon reports about it. Undefined if it reports nothing. */
export async function reportOf(browser, home, id) {
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  await page.addInitScript(() => {
    let channel;
    window.finished = new Promise((done) => {
      Object.defineProperty(window, '__STORYBOOK_ADDONS_CHANNEL__', { configurable: true, get: () => channel, set: (value) => { channel = value; value.on('storyFinished', done); } });
    });
  });
  await page.goto(`${home}/iframe.html?id=${id}&viewMode=story`);
  const { reporters } = await page.evaluate(() => window.finished);
  await page.close();
  return reporters.find(({ type }) => type === 'photo-contrast');
}
