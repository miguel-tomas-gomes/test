import { useEffect, useState } from 'react';
import { Smartphone } from 'lucide-react';

/** A phone held upright (touch screen, narrow). Tablets and computers are never blocked. */
const PHONE_PORTRAIT = '(pointer: coarse) and (orientation: portrait) and (max-width: 540px)';
/** Any phone, either way round (its short side is phone-sized). */
const PHONE = '(pointer: coarse) and (max-width: 540px), (pointer: coarse) and (max-height: 540px)';

export function useMedia(query: string): boolean {
  const [on, setOn] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const change = () => setOn(mq.matches);
    change();
    mq.addEventListener('change', change);
    return () => mq.removeEventListener('change', change);
  }, [query]);
  return on;
}

/**
 * Phones play in landscape only. Held upright, a "rotate your phone" screen covers the game.
 * On the first tap a phone also goes full screen and locks to landscape where the browser allows
 * it (Android); iPhones don't allow either, so there the rotate screen does the job.
 */
export function RotateGate() {
  const upright = useMedia(PHONE_PORTRAIT);

  useEffect(() => {
    if (!window.matchMedia(PHONE).matches) return;
    const once = () => {
      remove();
      const el = document.documentElement;
      if (document.fullscreenElement || !el.requestFullscreen) return;
      el.requestFullscreen({ navigationUI: 'hide' })
        .then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape'))
        .catch(() => {});
    };
    const remove = () => window.removeEventListener('pointerup', once);
    window.addEventListener('pointerup', once);
    return remove;
  }, []);

  if (!upright) return null;
  return (
    <div className="tabletop fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6 px-8 text-center">
      <Smartphone className="rotate-hint h-16 w-16 text-[#d4af37] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]" strokeWidth={1.5} />
      <p className="font-serif text-xl font-bold uppercase tracking-[0.12em] text-white [text-shadow:0_2px_6px_rgba(0,0,0,0.8)]">
        Roda o telemóvel
      </p>
      <p className="font-serif text-sm tracking-wide text-[#e8d9b0]">O Duelo Lusitano joga-se na horizontal.</p>
    </div>
  );
}
