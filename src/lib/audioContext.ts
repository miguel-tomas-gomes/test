/**
 * The one audio engine shared by the music and the sound effects. Phones handle a single engine
 * far better than two (no fighting over the speaker, one mute path, less CPU).
 *
 * It also deals with phone life cycles: sound pauses when the game goes to the background and
 * comes back when it returns, and any tap revives it after the system has interrupted it
 * (a call, the lock screen, another app taking the speaker).
 */

let ctx: AudioContext | null = null;

/** Formats the game ships its audio in, best first. Ogg is smaller; m4a is for older iPhones. */
export const AUDIO_EXT: 'ogg' | 'm4a' = (() => {
  try {
    const probe = document.createElement('audio');
    return probe.canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'm4a';
  } catch {
    return 'ogg';
  }
})();

export function sharedAudio(): AudioContext | null {
  if (ctx) return ctx;
  if (typeof window === 'undefined') return null;
  const AC: typeof AudioContext | undefined =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;

  // iPhone: play like a game (through the ringer's silent switch) instead of like a notification.
  try {
    const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'playback';
  } catch {
    /* not supported: nothing to do */
  }

  try {
    // A little more buffering than the default: fewer crackles on slower phones.
    ctx = new AC({ latencyHint: 'balanced' });
  } catch {
    try {
      ctx = new AC();
    } catch {
      return null;
    }
  }

  const c = ctx;
  const wake = () => {
    if (c.state !== 'running' && !document.hidden) void c.resume().catch(() => {});
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void c.suspend().catch(() => {});
    else wake();
  });
  window.addEventListener('pageshow', wake);
  // Capture phase, so it runs even when a game handler stops the event. Phones only count the
  // END of a touch as permission to play sound, hence pointerup / touchend / click as well.
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
    window.addEventListener(type, wake, true);
  }
  return ctx;
}
