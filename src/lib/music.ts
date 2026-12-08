/**
 * Gapless background music: each track in /audio/music/ is decoded once and played by a
 * looping AudioBufferSourceNode (sample-accurate, unlike <audio loop>). Browsers only allow
 * audio after a user gesture, so playback begins on the first click / tap / key press.
 */
import { AUDIO_EXT, sharedAudio } from './audioContext';
import { load, save } from './storage';

export interface Track {
  id: string;
  name: string;
  file: string;
  /** Exact loop length the track was rendered to (bars * beats * 60 / BPM). */
  loopSeconds: number;
  /**
   * Length of a lead-in at the start of the file. It is skipped: playback starts straight in the
   * loop, which runs from here to the end.
   */
  introSeconds?: number;
  /** How much of the end of the intro still plays before the loop (default: none of it). */
  leadInSeconds?: number;
  /** Sound-effect set in /audio/sfx/ (default: the track's own id). */
  sfxSet?: string;
}

/**
 * The song is fixed by context (user, 2026-12-01) and never remembered: Taberna (the default) plays
 * everywhere outside duels, Palmas plays during every duel and ends when the duel does, Floresta
 * plays on the map of Portugal, Cidade at city gates and in cities (neither has an effect set of
 * its own; both borrow Taberna's).
 * (Tormenta was retired: its song and sound effects are kept in audio-backup/ and
 * scripts/generate_bgm_tormenta.py, outside the game.)
 */
export const TRACKS: Track[] = [
  // The academy's song outside duels (user, 2026-12-08; the game's default, since it starts there):
  // calm, school-like: recorder, piano, glockenspiel, pizzicato, bassoon, 80 BPM, 34 bars, the whole
  // file loops (scripts/generate_bgm_academia.py, variant G "escola"). Master
  // audio-backup/masters/07-academia.wav.
  { id: 'academia', name: 'Academia', file: '07-academia.ogg', loopSeconds: 102, sfxSet: 'taberna' },
  // The rival student's theme (user, 2026-12-08: "v1 piano"), while he is on screen in the Átrio:
  // a 1-bar entrance (played once), then an 8-bar loop, D minor, 100 BPM
  // (scripts/generate_bgm_rival.py). Master audio-backup/masters/08-rival.wav.
  {
    id: 'rival',
    name: 'Rival',
    file: '08-rival.ogg',
    introSeconds: (1 * 4 * 60) / 100,
    leadInSeconds: (1 * 4 * 60) / 100,
    loopSeconds: (8 * 4 * 60) / 100,
    sfxSet: 'taberna',
  },
  // Taberna, Floresta, Cidade and the user's Shuffle were the old game's songs; their files moved to
  // audio-backup/unused_2026-12-08/ (final cut, 2026-12-08). Taberna's sound-effect set stays (the
  // academy songs use it).
  {
    id: 'palmas',
    name: 'Palmas',
    file: '03-palmas.ogg',
    // Piano band in F, 115 BPM (2026-12-08): a 2-bar electric-piano + shaker intro (played once),
    // then the 24-bar loop.
    introSeconds: (2 * 4 * 60) / 115,
    leadInSeconds: (2 * 4 * 60) / 115,
    loopSeconds: (24 * 4 * 60) / 115,
  },
];

const VOLUME = 0.32;
const DUCKED = 0.08;
/** Same song as .m4a where the browser can't play .ogg (older iPhones). */
const trackUrl = (t: Track) => `${import.meta.env.BASE_URL}audio/music/${t.file.replace(/\.ogg$/, `.${AUDIO_EXT}`)}`;

let ctx: AudioContext | null = null;
let gain: GainNode | null = null;
let source: AudioBufferSourceNode | null = null;
/** Decoded songs. Only the current song's set is kept (see SETS): a decoded minute of stereo is
    ~20-25 MB. */
const buffers = new Map<string, Promise<AudioBuffer | null>>();
/**
 * Songs that take turns on the same screens stay decoded together, so switching between them never
 * decodes a song in the middle of a fade (that made the character swaps stutter, 2026-12-08). The
 * academy set (Academia, the rival's theme, the duel's Palmas) is ~35 MB decoded, all mono.
 * A song in no set is kept alone.
 */
const SETS: string[][] = [['academia', 'rival', 'palmas']];
const setOf = (id: string) => SETS.find((s) => s.includes(id)) ?? [id];
/** Downloaded, not yet decoded files (see music.prefetch). */
const files = new Map<string, Promise<ArrayBuffer | null>>();
let enabled = load<boolean>('music', true);
let trackId = TRACKS[0].id;
let unlocked = false;
/** The song was ended (music.end) and stays silent until the next music.useTrack. */
let held = false;
/** Bumped on every play/stop so a slow decode never starts an outdated track. */
let generation = 0;

/** Callers waiting for the music to actually begin (see music.ready). */
let readyWaiters: (() => void)[] = [];
function flushReady(): void {
  const waiters = readyWaiters;
  readyWaiters = [];
  waiters.forEach((resolve) => resolve());
}

const currentTrack = () => TRACKS.find((t) => t.id === trackId) ?? TRACKS[0];

function context(): AudioContext | null {
  if (ctx) return ctx;
  ctx = sharedAudio();
  if (!ctx) return null;
  gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(ctx.destination);
  return ctx;
}

function fetchFile(t: Track): Promise<ArrayBuffer | null> {
  let p = files.get(t.id);
  if (!p) {
    const url = trackUrl(t);
    p = fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.arrayBuffer();
      })
      .catch((err) => {
        console.warn('[music] could not load', url, err);
        files.delete(t.id); // let a later attempt retry
        return null;
      });
    files.set(t.id, p);
  }
  return p;
}

function loadBuffer(c: AudioContext, t: Track): Promise<AudioBuffer | null> {
  let p = buffers.get(t.id);
  if (!p) {
    p = fetchFile(t).then((data) => {
      // decodeAudioData takes over the bytes, so the download can't be reused afterwards.
      files.delete(t.id);
      if (!data) return null;
      return c.decodeAudioData(data).catch((err) => {
        console.warn('[music] could not decode', t.file, err);
        return null;
      });
    });
    buffers.set(t.id, p);
  }
  return p;
}

async function play(): Promise<void> {
  const c = context();
  if (!c || !gain) return;
  if (held) {
    flushReady();
    return;
  }
  if (c.state === 'suspended') await c.resume();
  if (source) return;
  const gen = ++generation;
  const track = currentTrack();
  const buf = await loadBuffer(c, track);
  if (!buf || source || !enabled || held || gen !== generation) {
    flushReady();
    return;
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const intro = track.introSeconds ?? 0;
  src.loopStart = intro;
  src.loopEnd = Math.min(buf.duration, intro + track.loopSeconds);
  src.connect(gain);
  // Start a little before the loop (a few intro claps), never replayed when it loops.
  src.start(0, Math.max(0, intro - (track.leadInSeconds ?? 0)));
  source = src;
  flushReady();
  const now = c.currentTime;
  gain.gain.cancelScheduledValues(now);
  gain.gain.setValueAtTime(gain.gain.value, now);
  gain.gain.linearRampToValueAtTime(VOLUME, now + 1.2); // gentle fade-in
}

/** Fades the song out over `fade` seconds and stops it. */
function stop(fade = 0.4): void {
  generation++;
  if (!ctx || !gain || !source) return;
  const src = source;
  source = null;
  const now = ctx.currentTime;
  gain.gain.cancelScheduledValues(now);
  gain.gain.setValueAtTime(gain.gain.value, now);
  gain.gain.linearRampToValueAtTime(0, now + fade);
  src.stop(now + fade + 0.05);
}

export const music = {
  /**
   * Call once at startup. Music begins at once where the browser allows sound without a click,
   * otherwise on the first user gesture (if enabled).
   */
  armAutostart(): () => void {
    const c = context();
    if (c) {
      const tryStart = () => {
        if (c.state === 'running' && enabled && !source) {
          unlocked = true;
          void play();
        }
      };
      c.addEventListener('statechange', tryStart);
      tryStart();
    }
    const onGesture = () => {
      unlocked = true;
      if (enabled) void play();
      remove();
    };
    const remove = () => {
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('keydown', onGesture);
    };
    window.addEventListener('pointerdown', onGesture);
    window.addEventListener('keydown', onGesture);
    return remove;
  },

  /** Resolves once the song is playing (at once if music is off, ended or already playing). */
  ready(): Promise<void> {
    if (!enabled || held || source) return Promise.resolve();
    return new Promise((resolve) => readyWaiters.push(resolve));
  },

  /** True when the browser is letting this page play sound right now. */
  canPlay(): boolean {
    return ctx?.state === 'running';
  },

  isEnabled(): boolean {
    return enabled;
  },

  setEnabled(value: boolean): void {
    enabled = value;
    save('music', value);
    if (value) {
      unlocked = true; // the toggle click itself is a user gesture
      void play();
    } else stop();
  },

  track(): Track {
    return currentTrack();
  },

  /** Starts downloading a song (default: the current one; no decoding, no sound), so it can begin sooner. */
  prefetch(id: string = trackId): void {
    const t = TRACKS.find((x) => x.id === id);
    if (t && enabled && !buffers.has(t.id)) void fetchFile(t);
  },

  /**
   * Downloads AND decodes a song of the current song's set ahead of time (no sound), so a later
   * switch to it is instant. Call it while nothing is animating. Songs outside the set are only
   * downloaded (decoding them now would just be thrown away at the next switch).
   */
  warm(id: string): void {
    const t = TRACKS.find((x) => x.id === id);
    if (!t || !enabled) return;
    const c = context();
    if (c && setOf(trackId).includes(id)) void loadBuffer(c, t);
    else if (!buffers.has(t.id)) void fetchFile(t);
  },

  /**
   * Makes `id` the song for this screen. Already playing: nothing changes. Another song playing:
   * short fade-out, then the new loop fades in. Not allowed to play yet: it starts on the first
   * gesture (armAutostart). The choice is not saved. `fade` = how long the old song takes to fade
   * out before the new one starts (a duel opening uses a long one, user 2026-12-08).
   */
  useTrack(id: string, fade = 0.4): void {
    if (!TRACKS.some((t) => t.id === id)) return;
    if (id === trackId && !held && source) return;
    const wasPlaying = !!source;
    if (id !== trackId) {
      // Forget decoded songs outside the new song's set (freed once the fade-out ends); switching
      // back re-reads them from the browser cache.
      const keep = setOf(id);
      for (const k of [...buffers.keys()]) if (!keep.includes(k)) buffers.delete(k);
      trackId = id;
    }
    held = false;
    stop(fade);
    if (enabled && unlocked) {
      if (wasPlaying) window.setTimeout(() => void play(), fade * 1000 + 50);
      else void play();
    }
  },

  /** Ends the song with a slow fade (a duel is over). It stays silent until the next useTrack. */
  end(fade = 2.5): void {
    held = true;
    stop(fade);
    flushReady();
  },

  /** Lowers the music under a fanfare, then brings it back. */
  duck(seconds = 2.6): void {
    if (!ctx || !gain || !source || !unlocked) return;
    const now = ctx.currentTime;
    const g = gain.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(DUCKED, now + 0.15);
    g.setValueAtTime(DUCKED, now + seconds);
    g.linearRampToValueAtTime(VOLUME, now + seconds + 1.2);
  },

  /**
   * Light dip under a spoken line (approved 2026-12-01): the music drops to about half for
   * `seconds`, then comes back over 0.6 s. Calling it again re-times the dip; `dip(0)` (line
   * skipped) starts the recovery now.
   */
  dip(seconds: number): void {
    if (!ctx || !gain || !source || !unlocked || held) return;
    const now = ctx.currentTime;
    const g = gain.gain;
    const low = VOLUME * 0.55;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    if (seconds > 0) {
      g.linearRampToValueAtTime(low, now + 0.12);
      g.setValueAtTime(low, now + 0.12 + seconds);
      g.linearRampToValueAtTime(VOLUME, now + 0.12 + seconds + 0.6);
    } else {
      g.linearRampToValueAtTime(VOLUME, now + 0.6);
    }
  },
};
