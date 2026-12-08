import { useEffect, useState } from 'react';

/*
 * Image preloading. A picture that starts fading in before the browser has decoded it makes the
 * first frames of the fade hitch (the decode lands on the frame that first paints it). Screens ask
 * for their art here and start a fade only once it is ready. Each image is fetched and decoded once;
 * the Image objects are kept so the browser keeps the decoded copy around.
 */
const done = new Map<string, Promise<void>>();
const keep: HTMLImageElement[] = [];

/** Fetches and decodes the images (at most once each). Never rejects. */
export function preloadImages(urls: readonly string[]): Promise<void> {
  return Promise.all(
    urls.map((url) => {
      let p = done.get(url);
      if (!p) {
        const img = new Image();
        img.decoding = 'async';
        img.src = url;
        keep.push(img);
        p = img.decode().catch(() => {});
        done.set(url, p);
      }
      return p;
    }),
  ).then(() => {});
}

/** True once every image is decoded (also gives up after `maxWaitMs`, so a slow network never
    leaves a screen black). */
export function useImagesReady(urls: readonly string[], maxWaitMs = 4000): boolean {
  const key = urls.join('|');
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    const finish = () => live && setReady(true);
    void preloadImages(urls).then(finish);
    const id = window.setTimeout(finish, maxWaitMs);
    return () => {
      live = false;
      window.clearTimeout(id);
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return ready;
}
