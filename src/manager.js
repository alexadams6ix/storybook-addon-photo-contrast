import { createElement as h, Fragment, useEffect, useState } from 'react';
import { HIGHLIGHT, REMOVE_HIGHLIGHT, SCROLL_INTO_VIEW } from 'storybook/highlight';
import { AddonPanel, Badge, Button, EmptyTabContent } from 'storybook/internal/components';
import { STORY_CHANGED, STORY_FINISHED } from 'storybook/internal/core-events';
import { addons, types, useAddonState, useChannel, useParameter } from 'storybook/manager-api';
import { styled } from 'storybook/theming';
import { ID, MEASURE, MEASURED, PARAMETER } from './constants.js';

const PANEL = `${ID}/panel`;
const MARK = `${ID}/mark`;

const Head = styled.div(({ theme }) => ({
  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '10px 16px', borderBottom: `1px solid ${theme.appBorderColor}`,
}));
const Rows = styled.ul({ listStyle: 'none', margin: 0, padding: 0 });
const Row = styled.button(({ theme }) => ({
  display: 'grid', gridTemplateColumns: '72px minmax(0, 1fr) auto', alignItems: 'baseline', gap: 12, width: '100%', padding: '12px 16px',
  border: 0, borderBottom: `1px solid ${theme.appBorderColor}`, background: 'none', color: theme.color.defaultText, font: 'inherit', textAlign: 'left', cursor: 'pointer',
  '&:hover': { background: theme.background.hoverable },
  '&[aria-pressed="true"]': { background: theme.background.hoverable, boxShadow: `inset 3px 0 ${theme.color.secondary}` },
  '&:focus-visible': { outline: `2px solid ${theme.color.secondary}`, outlineOffset: -2 },
}));
const Words = styled.span({ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' });
const Hint = styled.span(({ theme }) => ({ display: 'block', marginTop: 4, color: theme.textMutedColor, lineHeight: 1.5 }));
const Ratio = styled.span({ fontVariantNumeric: 'tabular-nums', textAlign: 'right', whiteSpace: 'nowrap' });

/** What is wrong, and the smallest repair that helps. */
function advice({ passes, locked, share, ink, shade }) {
  if (locked) return 'Not measured, because the browser may not read the picture. Serve it from the address of your Storybook, or let its server send Access-Control-Allow-Origin. A WebGL canvas needs preserveDrawingBuffer.';
  if (passes) return null;
  const ways = [ink && `${ink} words`, shade && `a ${shade.colour} shade of ${shade.percent}% behind them`].filter(Boolean);
  return `Too weak at ${share < 1 ? 'less than 1' : share}% of the letters. ${ways.length ? `What would do: ${ways.join(', or ')}.` : 'Neither black nor white words would do, and no shade either.'}`;
}

const state = ({ passes, locked }) => (locked ? 'warning' : passes ? 'positive' : 'negative');
const LABEL = { positive: 'Pass', negative: 'Fail', warning: 'Unknown' };

function Text({ text, isChosen, onChoose }) {
  return h('li', null, h(Row, { type: 'button', 'aria-pressed': isChosen, onClick: onChoose },
    h('span', null, h(Badge, { compact: true, status: state(text) }, LABEL[state(text)])),
    h('span', { style: { minWidth: 0 } }, h(Words, { title: text.words }, text.words), h(Hint, null, advice(text) ?? `${text.size}px`)),
    h(Ratio, null, text.locked ? '–' : `${text.ratio} : 1`, h(Hint, null, `needs ${text.needed}`))));
}

const count = (texts, wanted) => texts.filter((text) => state(text) === wanted).length;

function summary(texts) {
  const all = `${texts.length} ${texts.length === 1 ? 'text' : 'texts'} on pictures`;
  if (count(texts, 'negative')) return `${count(texts, 'negative')} of ${all} cannot be read everywhere`;
  return count(texts, 'warning') ? `${count(texts, 'warning')} of ${all} could not be measured` : `${all}, readable everywhere`;
}

function Panel({ active }) {
  const [{ texts, error }, setResult] = useAddonState(ID, {});
  const [chosen, setChosen] = useState(null);
  const options = useParameter(PARAMETER, {});
  const emit = useChannel({
    [STORY_CHANGED]: () => { setChosen(null); setResult({}); },
    [STORY_FINISHED]: ({ reporters }) => { setChosen(null); setResult(reporters.find(({ type }) => type === ID)?.result ?? {}); },
    [MEASURED]: (result) => { setChosen(null); setResult(result); },
  }, [setResult]);

  const selector = texts?.[chosen]?.selector;
  useEffect(() => {
    if (!active || !selector) return undefined;
    emit(HIGHLIGHT, { id: MARK, selectors: [selector], styles: { outline: '2px solid #fff', outlineOffset: '4px', boxShadow: '0 0 0 8px #ff4785' } });
    emit(SCROLL_INTO_VIEW, selector);
    return () => emit(REMOVE_HIGHLIGHT, MARK);
  }, [active, selector, emit]);

  if (!active) return null;
  if (options.disable) return h(EmptyTabContent, { title: 'Switched off for this story', description: `Its parameters say ${PARAMETER}: { disable: true }.` });
  const again = h(Button, { size: 'small', variant: 'outline', ariaLabel: false, onClick: () => emit(MEASURE, options) }, 'Measure again');
  if (error) return h(EmptyTabContent, { title: 'The story could not be measured', description: error, footer: again });
  if (!texts) return h(EmptyTabContent, { title: 'Measuring', description: 'As soon as the story stands still.', footer: again });
  if (!texts.length) return h(EmptyTabContent, { title: 'No words on pictures here', description: 'This story shows no text on a photo, a gradient, a video or a drawing.', footer: again });
  return h(Fragment, null,
    h(Head, null, h('strong', { role: 'status' }, summary(texts)), again),
    h(Rows, null, texts.map((text, i) => h(Text, { key: text.selector, text, isChosen: chosen === i, onChoose: () => setChosen(chosen === i ? null : i) }))));
}

function Title() {
  const [{ texts = [] }] = useAddonState(ID, {});
  const worst = ['negative', 'warning'].find((wanted) => count(texts, wanted));
  return h('div', { style: { display: 'flex', alignItems: 'center', gap: 6 } }, h('span', null, 'Photo contrast'), worst && h(Badge, { compact: true, status: worst }, count(texts, worst)));
}

addons.register(ID, () => {
  addons.add(PANEL, {
    type: types.PANEL,
    title: Title,
    paramKey: PARAMETER,
    match: ({ viewMode }) => viewMode === 'story',
    render: ({ active }) => h(AddonPanel, { active }, h(Panel, { active })),
  });
});
