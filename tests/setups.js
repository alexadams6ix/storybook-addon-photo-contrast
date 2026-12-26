/**
 * Installs the packed addon in a new project and looks at what it reports: node tests/setups.js <framework> <storybook version>
 * Every project gets the same stories, written for its framework: white words on a grey picture, and on a white one. The
 * React project runs them with Vitest too, where the one that asks for an error has to fail.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { reportOf } from './report.js';
import { serve } from './serve.js';

const FRAMEWORKS = {
  'react-vite': { needs: { react: '^19', 'react-dom': '^19' }, story: ['import { createElement } from "react";', '() => createElement("div", { style }, words)'] },
  'react-webpack5': { needs: { react: '^19', 'react-dom': '^19', webpack: '^5' }, story: ['import { createElement } from "react";', '() => createElement("div", { style }, words)'] },
  'preact-vite': { needs: { preact: '^10' }, story: ['import { h } from "preact";', '() => h("div", { style }, words)'] },
  'vue3-vite': { needs: { vue: '^3' }, story: ['import { h } from "vue";', '() => () => h("div", { style }, words)'] },
  'web-components-vite': { needs: { lit: '^3' }, story: ['import { html } from "lit"; import { styleMap } from "lit/directives/style-map.js";', '() => html`<div style=${styleMap(style)}>${words}</div>`'] },
  'svelte-vite': {
    needs: { svelte: '^5', '@sveltejs/vite-plugin-svelte': '^7' },
    files: {
      'stories/Words.svelte': '<script>let { style, words } = $props();</script><div style={Object.entries(style).map(([name, value]) => `${name}: ${value}`).join("; ")}>{words}</div>',
      'vite.config.js': 'import { svelte } from "@sveltejs/vite-plugin-svelte"; export default { plugins: [svelte()] };',
    },
    story: ['import Component from "./Words.svelte";', '() => ({ Component, props: { style, words } })'],
  },
};

const [framework, version] = process.argv.slice(2);
const { needs, files = {}, story: [head, render] } = FRAMEWORKS[framework];
const hasTestRun = framework === 'react-vite';
const TEST_RUN = { needs: { '@storybook/addon-vitest': `^${version}`, '@vitest/browser-playwright': '^4', playwright: '*', vitest: '^4' }, addons: ['@storybook/addon-vitest'] };

const run = (command, args, options) => execFileSync(command, args, { stdio: 'inherit', ...options });
const folder = mkdtempSync(join(tmpdir(), 'photo-contrast-'));
const write = (name, text) => {
  mkdirSync(join(folder, name, '..'), { recursive: true });
  writeFileSync(join(folder, name), text);
};

const [{ filename }] = JSON.parse(execFileSync('npm', ['pack', '--json', '--pack-destination', folder]));
write('package.json', JSON.stringify({
  private: true,
  type: 'module',
  dependencies: {
    ...needs, ...(framework.endsWith('vite') && { vite: version === '9' ? '^7' : '^8' }), ...(hasTestRun && TEST_RUN.needs),
    storybook: `^${version}`, [`@storybook/${framework}`]: `^${version}`, 'storybook-addon-photo-contrast': `file:${filename}`,
  },
}));
const addons = ['storybook-addon-photo-contrast', ...(hasTestRun ? TEST_RUN.addons : [])];
write('.storybook/main.js', `export default { framework: '@storybook/${framework}', stories: ['../stories/*.stories.js'], addons: ${JSON.stringify(addons)}, core: { disableTelemetry: true } };`);
write('stories/words.stories.js', `${head}
const story = (grey, parameters) => {
  const style = { background: \`linear-gradient(\${grey}, \${grey})\`, color: '#fff', padding: '40px' };
  const words = 'White words';
  return { render: ${render}, parameters };
};
export default { title: 'Words' };
export const OnGrey = story('#767676');
export const OnWhite = story('#fff');
export const MustPass = story('#fff', { photoContrast: { test: 'error' } });
`);
if (hasTestRun) {
  // Before 10.3 a test run takes the addon only from a setup file, as the readme says.
  write('.storybook/vitest.setup.js', `import { setProjectAnnotations } from '@storybook/react-vite';
import * as photoContrast from 'storybook-addon-photo-contrast/preview';
setProjectAnnotations([photoContrast]);`);
  write('vitest.config.js', `import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
export default {
  plugins: [storybookTest({ configDir: '.storybook' })],
  test: { setupFiles: ${version === '9' ? "['.storybook/vitest.setup.js']" : '[]'}, browser: { enabled: true, headless: true, provider: playwright(), instances: [{ browser: 'chromium' }] } },
};`);
}
for (const [name, text] of Object.entries(files)) write(name, text);

run('npm', ['install', '--no-audit', '--no-fund'], { cwd: folder });
run('npx', ['storybook', 'build', '--output-dir', 'site'], { cwd: folder });

const server = await serve(join(folder, 'site'), 8815);
const browser = await chromium.launch();
try {
  const [grey, white] = await Promise.all(['on-grey', 'on-white'].map((name) => reportOf(browser, 'http://localhost:8815', `words--${name}`)));
  assert.deepEqual([grey.status, grey.result.texts.map(({ ratio }) => ratio)], ['passed', [4.54]]);
  assert.deepEqual([white.status, white.result.texts.map(({ ratio }) => ratio)], ['warning', [1]]);

  const page = await browser.newPage();
  await page.goto('http://localhost:8815/?path=/story/words--on-white&addonPanel=photo-contrast/panel');
  await page.getByText('1 of 1 text on pictures cannot be read everywhere').waitFor();
} finally {
  await browser.close();
  server.close();
}

if (hasTestRun) {
  assert.throws(() => run('npx', ['vitest', 'run', '--reporter=default', '--reporter=json', '--outputFile=results.json'], { cwd: folder }));
  const results = JSON.parse(readFileSync(join(folder, 'results.json'))).testResults.flatMap(({ assertionResults }) => assertionResults);
  assert.deepEqual(results.map(({ title, status }) => `${title}: ${status}`).sort(), ['Must Pass: failed', 'On Grey: passed', 'On White: passed']);
  assert.match(results.find(({ status }) => status === 'failed').failureMessages.join(), /"White words" has a contrast of 1 in its worst spot and needs 4.5/);
}
console.log(`${framework} with Storybook ${version}: everything is right`);
