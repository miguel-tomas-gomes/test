import { useEffect, useRef, useState } from 'react';
import { sfx } from '../lib/sound';

/**
 * Name entry (user, 2026-12-08; picked "A, start on Letras" on art-preview/nome.html).
 * "Letras": a wide board of letters to click/tap one by one (arrows + Enter move and press; typing on a
 * keyboard works too and lights the key). "Teclado": a plain text field (raises a phone's keyboard).
 * The first letter of each word is a capital on its own; "Aa" flips the case of the next letter only.
 */
/** Plain A-Z only, laid out QWERTY (user, 2026-12-08: the accent row cluttered the board; then
    "make it qwerty"). A physical keyboard can still type accented letters. The grid counts in
    HALF keys (COLS = 20 = 10 keys), so the rows can be staggered like a real keyboard. */
const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
const ROW_SHIFT = [0, 1, 3];
const COLS = 20;
/** Letter rows + the control row (Aa / Espaço / Apagar / Confirmar). */
const ROW_COUNT = ROWS.length + 1;
type Key =
  | { t: 'ch'; c: string; span: 2; row: number; col: number }
  | { t: 'case' | 'space' | 'back' | 'ok'; span: number; row: number; col: number };
const KEYS: Key[] = (() => {
  const out: Key[] = ROWS.flatMap((r, row) => [...r].map((c, i) => ({ t: 'ch' as const, c, span: 2 as const, row, col: ROW_SHIFT[row] + 2 * i })));
  let col = 0;
  for (const [t, span] of [['case', 3], ['space', 8], ['back', 4], ['ok', 5]] as const) {
    out.push({ t, span, row: ROWS.length, col });
    col += span;
  }
  return out;
})();
const SPACE = KEYS.findIndex((k) => k.t === 'space');
const BACK = KEYS.findIndex((k) => k.t === 'back');

function Slots({ name, max }: { name: string; max: number }) {
  return (
    <div className="mx-auto mb-[clamp(10px,2.6dvh,20px)] grid w-[min(100%,34rem)] gap-[clamp(3px,0.8dvh,6px)]" style={{ gridTemplateColumns: `repeat(${max}, 1fr)` }} aria-hidden>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className="nb-slot" data-filled={i < name.length || undefined} data-at={i === name.length || undefined}>
          {name[i] === ' ' ? '' : (name[i] ?? '')}
        </span>
      ))}
    </div>
  );
}

export function NameBoard({
  value: propValue,
  onChange: setValue,
  onConfirm,
  max,
  clean,
  live,
}: {
  value: string;
  onChange: (v: string) => void;
  onConfirm: () => void;
  max: number;
  clean: (s: string) => string;
  /** False while Inês's question is still typing: the board shows but takes no input. */
  live: boolean;
}) {
  // Latest name, so several keys landing before a re-render (fast typing) all build on each other.
  const latest = useRef(propValue);
  latest.current = propValue;
  const value = latest.current;
  const onChange = (v: string) => {
    latest.current = v;
    setValue(v);
  };
  const [mode, setMode] = useState<'letras' | 'teclado'>('letras');
  const [cur, setCur] = useState(-1);
  const [flip, setFlip] = useState(false);
  const [hit, setHit] = useState(-1);
  const field = useRef<HTMLInputElement>(null);
  const hitTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(hitTimer.current), []);

  const upperAt = (v: string) => (v === '' || v.endsWith(' ') || v.endsWith('-')) !== flip;
  const shown = (c: string, v = value) => (upperAt(v) ? c.toLocaleUpperCase('pt') : c.toLocaleLowerCase('pt'));
  const full = value.length >= max;
  const ok = value.trim() !== '';

  const flash = (i: number) => {
    if (i < 0) return;
    setHit(i);
    window.clearTimeout(hitTimer.current);
    hitTimer.current = window.setTimeout(() => setHit(-1), 110);
  };
  const add = (c: string) => {
    const n = clean(latest.current + c);
    if (n !== latest.current) {
      onChange(n);
      setFlip(false);
    }
  };
  const disabled = (k: Key) =>
    !live || (k.t === 'ok' ? !ok : k.t === 'back' ? !value : k.t === 'ch' || k.t === 'space' ? full : false);
  const press = (i: number) => {
    const k = KEYS[i];
    if (disabled(k)) return;
    flash(i);
    if (k.t === 'ch') add(shown(k.c, latest.current));
    else if (k.t === 'space') add(' ');
    else if (k.t === 'back') onChange(latest.current.slice(0, -1));
    else if (k.t === 'case') setFlip((f) => !f);
    else onConfirm();
  };
  const move = (dx: number, dy: number) => {
    if (cur < 0) return setCur(0);
    if (dx) return setCur((cur + dx + KEYS.length) % KEYS.length);
    const k = KEYS[cur];
    const row = (k.row + dy + ROW_COUNT) % ROW_COUNT;
    const mid = k.col + k.span / 2;
    let best = cur;
    let bestD = Infinity;
    KEYS.forEach((q, i) => {
      const d = Math.abs(q.col + q.span / 2 - mid);
      if (q.row === row && d < bestD) [best, bestD] = [i, d];
    });
    setCur(best);
    sfx.hover();
  };

  // Keyboard on the letter board: arrows + Enter, Backspace, and plain typing.
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e) => {
    if (!live || mode !== 'letras' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowRight') move(1, 0);
    else if (e.key === 'ArrowLeft') move(-1, 0);
    else if (e.key === 'ArrowDown') move(0, 1);
    else if (e.key === 'ArrowUp') move(0, -1);
    else if (e.key === 'Enter') {
      if (cur >= 0) press(cur);
      else if (ok) onConfirm();
    } else if (e.key === 'Backspace') {
      onChange(latest.current.slice(0, -1));
      flash(BACK);
    } else if (e.key.length === 1 && /[\p{L} '-]/u.test(e.key)) {
      // Word starts become capitals; other letters keep the case typed. The key lights up.
      add(upperAt(latest.current) ? e.key.toLocaleUpperCase('pt') : e.key);
      setCur(-1);
      const up = e.key.toLocaleUpperCase('pt');
      flash(e.key === ' ' ? SPACE : KEYS.findIndex((k) => k.t === 'ch' && k.c === up));
    } else return;
    e.preventDefault();
  };
  useEffect(() => {
    const on = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  useEffect(() => {
    if (mode !== 'teclado' || !live) return;
    const f = field.current;
    if (!f) return;
    f.focus();
    f.setSelectionRange(f.value.length, f.value.length);
  }, [mode, live]);

  const label = (k: Key) => {
    if (k.t === 'ch') return shown(k.c);
    if (k.t === 'case') return <span className="font-sans text-[1.5em] font-semibold normal-case">Aa</span>;
    if (k.t === 'space') return 'Espaço';
    if (k.t === 'ok') return 'Confirmar';
    return (
      <>
        <svg viewBox="0 0 20 20" className="h-[1.4em] w-[1.4em]" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinejoin="round" aria-hidden>
          <path d="M7 4h10v12H7l-5-6z" />
          <path d="M10 8l4 4M14 8l-4 4" strokeLinecap="round" />
        </svg>
        Apagar
      </>
    );
  };

  return (
    <div className="relative">
      <div className="absolute right-0 top-[calc(-1*clamp(14px,3.4dvh,26px))] z-[1] flex gap-[6px]">
        {(['letras', 'teclado'] as const).map((m) => (
          <button
            key={m}
            type="button"
            className="nb-mode"
            aria-pressed={mode === m}
            onClick={() => {
              setMode(m);
              setCur(-1);
            }}
          >
            {m === 'letras' ? (
              <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden>
                <rect x="2" y="3" width="4" height="4" /><rect x="8" y="3" width="4" height="4" /><rect x="14" y="3" width="4" height="4" />
                <rect x="2" y="9" width="4" height="4" /><rect x="8" y="9" width="4" height="4" /><rect x="14" y="9" width="4" height="4" />
                <rect x="5" y="15" width="10" height="3" />
              </svg>
            ) : (
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden>
                <rect x="1.5" y="5" width="17" height="11" rx="1.5" />
                <path d="M5 8.5h1M8 8.5h1M11 8.5h1M14 8.5h1M5 12.5h10" strokeLinecap="round" />
              </svg>
            )}
            {m === 'letras' ? 'Letras' : 'Teclado'}
          </button>
        ))}
      </div>

      {mode === 'letras' ? (
        <>
          <p className="sr-only" aria-live="polite">{value}</p>
          <Slots name={value} max={max} />
          <div className="grid gap-x-[clamp(4px,1dvh,8px)] gap-y-[clamp(5px,1.3dvh,9px)]" onPointerLeave={() => setCur(-1)} style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)` }}>
            {KEYS.map((k, i) => (
              <button
                key={i}
                type="button"
                className="nb-key"
                data-wide={k.t !== 'ch' || undefined}
                data-primary={k.t === 'ok' || undefined}
                data-current={i === cur || undefined}
                data-hit={i === hit || undefined}
                data-on={(k.t === 'case' && flip) || undefined}
                style={{ gridColumn: `${k.col + 1} / span ${k.span}`, gridRow: k.row + 1 }}
                disabled={disabled(k)}
                aria-label={k.t === 'case' ? 'Maiúscula / minúscula' : undefined}
                onPointerEnter={(e) => {
                  if (e.pointerType !== 'mouse' || i === cur) return;
                  setCur(i);
                  if (!disabled(k)) sfx.hover();
                }}
                onClick={() => press(i)}
              >
                {label(k)}
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="mx-auto w-[min(100%,34rem)]">
          <input
            ref={field}
            type="text"
            value={value}
            maxLength={max}
            autoComplete="off"
            autoCapitalize="words"
            enterKeyHint="done"
            spellCheck={false}
            aria-label="O teu nome"
            placeholder="O teu nome"
            disabled={!live}
            onChange={(e) => onChange(clean(e.target.value))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && ok) {
                e.preventDefault();
                onConfirm();
              }
            }}
            className="nb-field"
          />
          <div className="mt-[clamp(10px,2.4dvh,18px)] flex justify-center">
            <button type="button" className="nb-key w-[clamp(120px,26dvh,190px)]" data-wide data-primary disabled={!live || !ok} onClick={onConfirm}>
              Confirmar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
