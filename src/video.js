/**
 * Videos as still pictures. The library that copies the page would load each one again, and wait for ever for one that nobody
 * has started. But if a video has a poster and no file, it takes the poster. So for a moment every video looks like that.
 */

/** A poster stays until the video starts, even if the first frame is there already. */
export const showsPoster = ({ poster, readyState, played, currentTime }) => readyState < 2 || (poster && !played.length && !currentTime);

function frameOf(video) {
  const { videoWidth, videoHeight, clientWidth, clientHeight } = video;
  const scale = Math.min(1, Math.max(clientWidth / videoWidth, clientHeight / videoHeight));
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.ceil(videoWidth * scale), height: Math.ceil(videoHeight * scale) });
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL();
}

/**
 * @param {HTMLVideoElement[]} videos
 * @param {string} nothing the address of an empty picture
 * @returns the address of each picture and the video it comes from, and a function that brings the videos back
 */
export function holdStill(videos, nothing) {
  const stills = new Map();
  for (const video of videos) {
    let poster = video.poster || nothing;
    if (!showsPoster(video)) {
      // Another site's video cannot be read.
      try { poster = frameOf(video); } catch { poster = nothing; }
    }
    stills.set(poster, video);
    Object.defineProperties(video, { poster: { value: poster, configurable: true }, currentSrc: { value: '', configurable: true } });
  }
  return { stills, release: () => videos.forEach((video) => { delete video.poster; delete video.currentSrc; }) };
}
