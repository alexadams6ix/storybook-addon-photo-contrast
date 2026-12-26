import { addons } from 'storybook/preview-api';
import { ID, MEASURE, MEASURED, PARAMETER } from './constants.js';
import { measureStory } from './story.js';

/** A test run without Storybook around it has to fail by itself. */
function isAlone() {
  try {
    return import.meta.env.VITEST_STORYBOOK === 'false';
  } catch {
    return false;
  }
}

const describe = ({ words, ratio, needed }) => `"${words}" has a contrast of ${ratio} in its worst spot and needs ${needed}`;

export const parameters = { [PARAMETER]: { test: 'todo' } };

export const afterEach = async ({ reporting, parameters: { [PARAMETER]: options = {} }, globals, viewMode }) => {
  // Test runs without a real browser have nothing to draw with.
  if (options.disable || options.test === 'off' || viewMode !== 'story' || globals.ghostStories || typeof OffscreenCanvas === 'undefined') return;
  const bad = options.test === 'error' ? 'failed' : 'warning';
  let result, status;
  try {
    result = { texts: await measureStory(options) };
    const weak = result.texts.filter(({ passes }) => !passes);
    if (!weak.length) status = 'passed';
    else status = weak.every(({ locked }) => locked) ? 'warning' : bad;
  } catch (error) {
    result = { error: error.message };
    status = bad;
  }
  reporting.addReport({ type: ID, version: 1, result, status });
  if (status === 'failed' && isAlone()) throw new Error(result.error ?? result.texts.filter(({ passes, locked }) => !passes && !locked).map(describe).join('\n'));
};

let running = 0;
addons.getChannel().on(MEASURE, async (options) => {
  running += 1;
  const turn = running;
  const result = await measureStory(options).then((texts) => ({ texts }), (error) => ({ error: error.message }));
  if (turn === running) addons.getChannel().emit(MEASURED, result);
});
