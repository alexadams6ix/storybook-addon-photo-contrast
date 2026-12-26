/**
 * Pictures of one known colour, so that every result can be worked out by hand: white on #767676 is 4.54, on #777777 it
 * is 4.47. The tests read these stories.
 */

const picture = (...colours) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200">${colours.map((fill, i) => `<rect x="${(400 / colours.length) * i}" width="${400 / colours.length + 1}" height="200" fill="${fill}"/>`).join('')}</svg>`)}`;
const GREY = picture('#767676');
const WORDS = 'White words on grey';

const box = (inside, style = '') => `<div style="position: relative; width: 400px; height: 200px; color: #fff; ${style}">${inside}</div>`;
const over = (words = WORDS, style = '') => `<p class="over" style="position: absolute; left: 20px; top: 80px; margin: 0; ${style}">${words}</p>`;
const img = (source = GREY) => `<img src="${source}" alt="" width="400" height="200" style="display: block">`;

const story = (render, parameters) => ({ render: typeof render === 'string' ? () => render : render, parameters });

export default { title: 'Cases' };

export const Image = story(box(img() + over()));
export const Background = story(box(over(), `background-image: url('${GREY}')`));
export const Gradient = story(box(over(), 'background-image: linear-gradient(#777, #777)'));
export const HalfDarkHalfWhite = story(box(over('White words that run from black into white, all in one line', 'white-space: nowrap; font-size: 13px'), `background-image: url('${picture('#000', '#fff')}')`));
export const PictureElement = story(box(`<picture><source srcset="grey.png"><img src="white.png" alt="" width="400" height="200" style="display: block"></picture>${over()}`));
/** The dark half ends two pixels after the last letter. A drawing that is only slightly shifted gets this wrong. */
export const UpToTheEdge = story(box(over(WORDS, 'left: auto; right: 202px'), `background-image: url('${picture('#000', '#fff')}')`));

/** In this font the last letters reach the white half. In any other they stay on the black one. */
const ownFont = (css) => ({
  ...story(box(over('ABCDEFGHIJ', 'font: 24px Blocks'), `background-image: url('${picture('#000', '#fff')}')`)),
  loaders: [async () => {
    const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: css });
    await new Promise((done) => { link.onload = done; document.head.append(link); });
    await document.fonts.load('24px Blocks');
  }],
});
export const OwnFont = ownFont('blocks.css');

export const LargeWords = story(box(img(picture('#949494')) + over('Large', 'font-size: 24px')));
export const VideoPoster = story(box(`<video poster="${GREY}" width="400" height="200" style="display: block"></video>${over()}`));
/** Its poster is a square and stands in the middle. The first words have only the white page behind them. */
export const VideoThatNobodyStarted = story(box(`<video src="not-asked-for.webm" preload="none" poster="grey.png" width="400" height="200" style="display: block"></video>${over()}`));
/** Loaded, but not started. The poster is white, and so are the words. */
export const LoadedVideo = {
  ...story(box(`<video src="grey.webm" poster="white.png" preload="auto" muted width="400" height="200" style="display: block; object-fit: fill"></video>${over()}`)),
  play: ({ canvasElement }) => new Promise((resolve) => {
    const video = canvasElement.querySelector('video');
    if (video.readyState > 1) resolve();
    else video.addEventListener('loadeddata', resolve, { once: true });
  }),
};
export const PlayingVideo = story(box(`<video src="grey.webm" poster="white.png" autoplay muted loop playsinline width="400" height="200" style="display: block"></video>${over()}`));
/** The server of the tests takes its time with it. Until then the picture has no height, and the words stand on nothing. */
export const LatePicture = story(`<div style="position: relative; width: 400px; color: #fff"><img src="grey.png?late" alt="" style="display: block; width: 100%">${over()}</div>`);
export const LazyFarDown = story(`<div style="height: 9000px"></div>${box(`<img src="grey.png?lazy" loading="lazy" alt="" width="400" height="200" style="display: block">${over()}`)}`);

export const Canvas = story(() => {
  const root = document.createElement('div');
  root.innerHTML = box(`<canvas width="400" height="200" style="display: block"></canvas>${over()}`);
  const brush = root.querySelector('canvas').getContext('2d');
  brush.fillStyle = '#767676';
  brush.fillRect(0, 0, 400, 200);
  return root;
});

export const Drawing = story(box(`<svg width="400" height="200" style="display: block"><rect width="400" height="200" fill="#767676"/></svg>${over()}`));
export const WordsInADrawing = story(`<svg width="400" height="200" style="display: block"><image href="${GREY}" width="400" height="200"/><text x="20" y="100" fill="#fff">${WORDS}</text></svg>`);
export const PictureOfBefore = story(`<style>.sheet::before { content: ""; position: absolute; inset: 0; background: linear-gradient(#767676, #767676); }</style><div class="sheet" style="position: relative; width: 400px; height: 200px; color: #fff">${over()}</div>`);
export const PhotoOfAfter = story(`<style>.photo::after { content: ""; position: absolute; inset: 0; background: url("grey.png"); } .photo > * { z-index: 1; }</style><div class="photo" style="position: relative; width: 400px; height: 200px; color: #fff">${over()}</div>`);

export const ShadowRoot = story(() => {
  const root = document.createElement('div');
  root.id = 'host';
  root.attachShadow({ mode: 'open' }).innerHTML = box(`${img()}${over('Words in the shadow')}<div style="position: absolute; left: 20px; top: 120px"><slot></slot></div>`);
  root.innerHTML = '<span>Words in a slot</span>';
  return root;
});

export const SeeThroughWords = story(box(img(picture('#000')) + over(WORDS, 'color: rgb(255 255 255 / 0.5)')));
export const FadedWords = story(box(img(picture('#000')) + over(WORDS, 'opacity: 0.5')));
export const FadedTogether = story(box(img(picture('#000')) + over(), 'opacity: 0.5'));
export const WordsFilledWithAPicture = story(box(img() + over(WORDS, 'font: 900 30px/1.2 system-ui, sans-serif; background: linear-gradient(#fff, #fff); background-clip: text; -webkit-text-fill-color: transparent')));
export const BlendedWords = story(box(img(picture('#fff')) + over(WORDS, 'font: 900 30px/1.2 system-ui, sans-serif; mix-blend-mode: difference')));
export const FilteredWords = story(box(img() + over(WORDS, 'color: #000; filter: invert(1)')));
export const DarkEdge = story(box(img(picture('#fff')) + over(WORDS, 'font-size: 18px; text-shadow: 0 0 3px #000, 0 0 3px #000, 0 0 3px #000, 0 0 3px #000')));
export const SoftShadow = story(box(img(picture('#fff')) + over(WORDS, 'font-size: 18px; text-shadow: 0 1px 2px rgb(0 0 0 / 0.5)')));
/** Two pages where the body does not begin in the corner. A copy that is shifted by more than a line shows no words there. */
export const MarginAbove = story(`<div style="margin-top: 64px">${box(over(WORDS, 'top: 74px'), 'background-image: linear-gradient(#000 50%, #fff 50%)')}</div>`);
export const FramedPage = story(`<style>html { margin: 7px; border: 5px solid #000; padding: 11px; } body { margin: 40px !important; }</style>${box(over(WORDS, 'top: 74px'), 'background-image: linear-gradient(#000 50%, #fff 50%)')}`);
export const Turned = story(box(img() + over(WORDS, 'rotate: -12deg')));
export const FarDown = story(`<div style="height: 1800px"></div>${box(img() + over())}`);
export const DarkPage = story(`<style>html { background: #767676; } body { background: none; }</style>${box(over(), 'background-image: linear-gradient(transparent, transparent)')}`);
export const SameColour = story(box(img(picture('#fff')) + over()));
export const Unfolded = story(`<div style="display: contents">${box(img() + over('<span style="display: contents">White words on grey</span>'))}</div>`);

export const OnASolidLabel = story(box(img() + over('Label', 'padding: 4px 8px; background: #111')));
export const PictureBehindASheet = story(box(`${img()}<section style="position: absolute; inset: 0; background: #111">${over()}</section>`));
export const PictureBeside = story(`<div style="display: flex; gap: 0; color: #111; background: #fff">${img().replace('400', '40')}<p>Words beside a picture</p></div>`);
export const SwitchedOff = story(box(`${img()}<button disabled style="position: absolute; left: 20px; top: 80px; border: 0; background: none">Not now</button>`));
export const Invisible = story(box(img() + over('Hidden', 'visibility: hidden') + over('Faded out', 'opacity: 0')));
export const ForScreenReaders = story(box(img() + over('Only read aloud', 'width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap')));
export const ScrolledAway = story(box(`${img()}<div style="position: absolute; inset: 0; height: 60px; overflow: hidden"><p style="margin: 300px 0 0">Further down</p></div>`));
export const CutOffLines = story(box(`${img(picture('#fff'))}<div style="position: absolute; left: 20px; top: 20px; width: 200px; background: #111"><p style="margin: 0; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2">Two lines of this long text can be seen on the dark label, and the others are cut off below it, where the picture is white.</p></div>`));
export const PictureCutOff = story(`<div style="width: 400px; height: 60px; overflow: hidden">${img()}</div><p style="margin: 0; color: #fff; background: none">Words below its frame</p>`);
export const Covered = story(box(`${img()}${over('Behind the second slide')}<div style="position: absolute; inset: 0">${img(picture('#333'))}</div>`));
export const BehindADialog = story(box(`${img(picture('#fff'))}${over()}<div role="dialog" aria-modal="true" style="position: absolute; inset: 60px 20px 20px 200px; color: #fff">In the dialog</div>`));
export const Emoji = story(box(img(picture('#ff9800')) + over('🔥')));

export const Ignored = story(box(img(picture('#fff')) + over('A brand name', '') + over('Words', 'top: 120px; color: #000')), { photoContrast: { ignore: '.over:first-of-type' } });
export const Disabled = story(box(img(picture('#fff')) + over()), { photoContrast: { disable: true } });
export const Strict = story(box(img() + over()), { photoContrast: { level: 'AAA' } });
export const MustPass = story(box(img(picture('#fff')) + over()), { photoContrast: { test: 'error' } });

/** The tests have a second server. It gives its pictures, but does not let pages read them. Its fonts are open to all. */
export const ClosedServer = { ...story(box(img('http://localhost:8814/cabin.jpg') + over())), tags: ['!dev'] };
export const FontFromAnotherServer = { ...ownFont('http://localhost:8814/blocks.css'), tags: ['!dev'] };
