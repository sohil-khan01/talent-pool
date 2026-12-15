import { useState, useEffect, useRef } from 'react';

// The toast card. Use the toast helper to raise one: `import { toast } from '../utils/toast'`.
const ICONS = {
  success: <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />,
  error: <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />,
  warning: <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />,
  info: <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M12 2a10 10 0 100 20A10 10 0 0012 2z" />,
};
const TITLES = { success: 'Success', error: 'Something went wrong', warning: 'Please check', info: 'Note' };
// accent = left stripe and progress bar, chip = icon bubble
const TONES = {
  success: { accent: 'bg-emerald-500', chip: 'bg-emerald-100 text-emerald-600', chipDark: 'bg-emerald-500/15 text-emerald-400' },
  error: { accent: 'bg-red-500', chip: 'bg-red-100 text-red-600', chipDark: 'bg-red-500/15 text-red-400' },
  warning: { accent: 'bg-amber-500', chip: 'bg-amber-100 text-amber-600', chipDark: 'bg-amber-500/15 text-amber-400' },
  info: { accent: 'bg-blue-500', chip: 'bg-blue-100 text-blue-600', chipDark: 'bg-blue-500/15 text-blue-400' },
};

function ToastItem({ id, type = 'info', message, duration = 4000, onRemove, dark }) {
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(100);
  const left = useRef(duration);        // time still to go, so hovering pauses the countdown

  useEffect(() => {
    const show = setTimeout(() => setVisible(true), 10);
    return () => clearTimeout(show);
  }, []);

  useEffect(() => {
    if (paused) return undefined;
    const started = Date.now();
    const tick = setInterval(() => {
      const remaining = Math.max(0, left.current - (Date.now() - started));
      setProgress((remaining / duration) * 100);
    }, 40);
    const done = setTimeout(() => {
      setVisible(false);
      setTimeout(() => onRemove(id), 250);
    }, left.current);
    return () => {
      clearInterval(tick);
      clearTimeout(done);
      left.current = Math.max(0, left.current - (Date.now() - started));
    };
  }, [paused, duration, id, onRemove]);

  const tone = TONES[type] || TONES.info;
  const close = () => { setVisible(false); setTimeout(() => onRemove(id), 250); };

  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`relative flex items-start gap-3 w-[22rem] max-w-[calc(100vw-2rem)] pl-5 pr-3 py-3 rounded-2xl border shadow-2xl backdrop-blur-md overflow-hidden transition-all duration-300 ease-out ${
        dark ? 'bg-slate-800/95 border-slate-700 text-slate-100' : 'bg-white/95 border-slate-200 text-slate-800'
      } ${visible ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-8'}`}
    >
      <span className={`absolute left-0 top-0 bottom-0 w-1.5 ${tone.accent}`} />
      <span className={`mt-0.5 w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${dark ? tone.chipDark : tone.chip}`}>
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>{ICONS[type] || ICONS.info}</svg>
      </span>
      <div className="flex-1 min-w-0">
        <p className={`text-xs font-semibold uppercase tracking-wide ${dark ? 'text-slate-400' : 'text-slate-500'}`}>{TITLES[type] || TITLES.info}</p>
        <p className="text-sm font-medium leading-snug mt-0.5 break-words">{message}</p>
      </div>
      <button
        onClick={close}
        className={`mt-0.5 p-1 rounded-md shrink-0 cursor-pointer transition-colors ${dark ? 'text-slate-400 hover:bg-slate-700' : 'text-slate-400 hover:bg-slate-100'}`}
        aria-label="Dismiss"
      >
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
      <div className={`absolute bottom-0 left-0 h-0.5 ${tone.accent}`} style={{ width: `${progress}%` }} />
    </div>
  );
}

export function ToastContainer({ toasts, onRemove }) {
  if (!toasts.length) return null;
  const dark = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  return (
    <div className="fixed top-5 right-5 z-[9999] flex flex-col gap-2.5 pointer-events-none" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="pointer-events-auto">
          <ToastItem {...t} onRemove={onRemove} dark={dark} />
        </div>
      ))}
    </div>
  );
}
