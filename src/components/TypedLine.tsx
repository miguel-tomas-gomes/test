import { useEffect, useMemo, useRef, useState } from 'react';
import { music } from '../lib/music';
import { isLetter, PAUSE_LONG_S, PAUSE_SHORT_S, pip, TYPE_CPS } from '../lib/speech';

/** Seconds to wait after each character, and whether it pips (every second letter). */
interface Beat {
  wait: number;
  pip: boolean;
  lift: boolean;
}

function plan(text: string): Beat[] {
  const chars = [...text];
  let letters = 0;
  return chars.map((ch, i) => {
    let wait = 1 / TYPE_CPS;
    if (',;:—'.includes(ch)) wait = PAUSE_SHORT_S;
    else if ('.!?…'.includes(ch)) wait = PAUSE_LONG_S;
    if (!isLetter(ch)) return { wait, pip: false, lift: false };
    const speaks = letters++ % 2 === 0;
    // Lift the last few letters before a question mark (same sentence only).
    let lift = false;
    let left = 0;
    for (let j = i + 1; j < chars.length; j++) {
      const c = chars[j];
      if ('.!…'.includes(c)) break;
      if (c === '?') {
        lift = left < 6;
        break;
      }
      if (isLetter(c)) left++;
    }
    return { wait, pip: speaks, lift };
  });
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * A dialogue line that types out letter by letter with the talking voice (lib/speech.ts), while
 * the music dips. It can't be skipped (user, 2026-12-08). The untyped part is laid out
 * but invisible, so the box never changes size; screen readers get the whole line at once.
 * With reduced motion the line appears whole and silent. Typing waits until `ready` (e.g. the
 * screen's fade-in has finished). `onDone` fires once the whole line is typed out, so a screen can
 * hold back its answers until then.
 */
export function TypedLine({
  text,
  ready = true,
  onDone,
  silent = false,
}: {
  text: string;
  ready?: boolean;
  onDone?: () => void;
  /** Narration (nobody speaking): types out without the talking voice or the music dip. */
  silent?: boolean;
}) {
  const chars = useMemo(() => [...text], [text]);
  const beats = useMemo(() => plan(text), [text]);
  const [shown, setShown] = useState(() => (reducedMotion() ? chars.length : 0));
  const timer = useRef<number | undefined>(undefined);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const doneFor = useRef<string | null>(null);

  useEffect(() => {
    if (shown < chars.length || (!ready && !reducedMotion()) || doneFor.current === text) return;
    doneFor.current = text;
    onDoneRef.current?.();
  }, [shown, chars.length, ready, text]);

  useEffect(() => {
    if (reducedMotion()) {
      setShown(chars.length);
      return;
    }
    setShown(0);
    if (!ready) return;
    const total = beats.reduce((s, b) => s + b.wait, 0);
    if (!silent) music.dip(total);
    let i = 0;
    const next = () => {
      const b = beats[i];
      if (b.pip && !silent) pip(chars[i], b.lift);
      i++;
      setShown(i);
      if (i < chars.length) timer.current = window.setTimeout(next, b.wait * 1000);
    };
    timer.current = window.setTimeout(next, 120);
    return () => {
      window.clearTimeout(timer.current);
      music.dip(0);
    };
  }, [chars, beats, ready, silent]);

  // No skipping (user, 2026-12-08): tapping or pressing Enter while a line types used to show it all
  // at once, and fast tapping then raced through lines while characters were still swapping.
  return (
    <span>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {chars.slice(0, shown).join('')}
        <span className="invisible">{chars.slice(shown).join('')}</span>
      </span>
    </span>
  );
}
