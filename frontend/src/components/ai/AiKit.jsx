/**
 * Small shared pieces for every AI feature, so Talent Radar, JD Matcher, Resume Customizer,
 * Messaging and Hiring Pipeline all look and behave the same.
 */
import { HiSparkles, HiExclamationTriangle, HiCheckCircle, HiXCircle } from 'react-icons/hi2';

/** Small "AI" or "Rules" label showing who produced an answer. */
export function SourceBadge({ parsedBy, cached, darkMode }) {
  const ai = parsedBy === 'ai';
  return (
    <span
      title={ai ? (cached ? 'AI answer (saved from earlier)' : 'Written by AI') : 'Rule-based answer (AI was not used)'}
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
        ai
          ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white'
          : darkMode ? 'bg-slate-700 text-slate-300' : 'bg-slate-100 text-slate-600'
      }`}
    >
      <HiSparkles className="w-3 h-3" />
      {ai ? 'AI' : 'Rules'}
    </span>
  );
}

/** Heading with the AI sparkle, used at the top of every AI panel. */
export function AiTitle({ children, parsedBy, cached, darkMode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center flex-shrink-0">
        <HiSparkles className="w-4 h-4 text-white" />
      </span>
      <h3 className={`text-sm sm:text-base font-bold ${darkMode ? 'text-white' : 'text-slate-800'}`}>{children}</h3>
      {parsedBy && <SourceBadge parsedBy={parsedBy} cached={cached} darkMode={darkMode} />}
    </div>
  );
}

/** Tells the user, once, that the AI could not be used and a rule-based answer is shown instead. */
export function AiNotice({ note, darkMode }) {
  if (!note) return null;
  return (
    <div className={`flex items-start gap-2 text-xs rounded-lg px-3 py-2 ${darkMode ? 'bg-amber-900/20 text-amber-300' : 'bg-amber-50 text-amber-800'}`}>
      <HiExclamationTriangle className="w-4 h-4 flex-shrink-0 mt-px" />
      <span>{note}. Showing the standard rule-based result instead.</span>
    </div>
  );
}

export function ErrorNotice({ message, darkMode }) {
  if (!message) return null;
  return (
    <div role="alert" className={`flex items-start gap-2 text-sm rounded-lg px-3 py-2 ${darkMode ? 'bg-red-900/20 text-red-300' : 'bg-red-50 text-red-700'}`}>
      <HiXCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
      <span>{message}</span>
    </div>
  );
}

/** Gradient primary button with a built-in spinner. */
export function AiButton({ children, loading, disabled, onClick, type = 'button', size = 'md', variant = 'primary', darkMode, className = '' }) {
  const pad = size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2.5 text-sm';
  const look = variant === 'primary'
    ? 'bg-gradient-to-r from-violet-600 to-blue-600 text-white shadow-md hover:shadow-lg hover:from-violet-700 hover:to-blue-700'
    : darkMode
      ? 'bg-slate-700 text-slate-100 hover:bg-slate-600 border border-slate-600'
      : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-300';
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${pad} ${look} ${className}`}
    >
      {loading
        ? <span className="w-4 h-4 rounded-full border-2 border-current border-t-transparent animate-spin" />
        : variant === 'primary' && <HiSparkles className="w-4 h-4" />}
      {children}
    </button>
  );
}

export function Skeleton({ lines = 3, darkMode }) {
  const bar = darkMode ? 'bg-slate-700' : 'bg-slate-200';
  return (
    <div className="space-y-2 animate-pulse" aria-busy="true" aria-label="Loading">
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className={`h-3 rounded ${bar}`} style={{ width: `${100 - i * 14}%` }} />
      ))}
    </div>
  );
}

export function Chip({ children, tone = 'blue', darkMode }) {
  const tones = {
    blue: darkMode ? 'bg-blue-900/30 text-blue-300 border-blue-800' : 'bg-blue-50 text-blue-700 border-blue-200',
    green: darkMode ? 'bg-green-900/30 text-green-300 border-green-800' : 'bg-green-50 text-green-700 border-green-200',
    red: darkMode ? 'bg-red-900/30 text-red-300 border-red-800' : 'bg-red-50 text-red-700 border-red-200',
    violet: darkMode ? 'bg-violet-900/30 text-violet-300 border-violet-800' : 'bg-violet-50 text-violet-700 border-violet-200',
    amber: darkMode ? 'bg-amber-900/30 text-amber-300 border-amber-800' : 'bg-amber-50 text-amber-800 border-amber-200',
    slate: darkMode ? 'bg-slate-700 text-slate-300 border-slate-600' : 'bg-slate-100 text-slate-600 border-slate-200',
  };
  return <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${tones[tone]}`}>{children}</span>;
}

/** Bullet list with a check or cross icon. */
export function PointList({ items, kind = 'good', darkMode, empty }) {
  if (!items?.length) return empty ? <p className={`text-xs ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>{empty}</p> : null;
  const Icon = kind === 'good' ? HiCheckCircle : HiXCircle;
  const color = kind === 'good' ? (darkMode ? 'text-green-400' : 'text-green-600') : (darkMode ? 'text-red-400' : 'text-red-500');
  return (
    <ul className="space-y-1.5">
      {items.map((t, i) => (
        <li key={i} className={`flex items-start gap-2 text-sm ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
          <Icon className={`w-4 h-4 flex-shrink-0 mt-0.5 ${color}`} />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}

export function ScoreRing({ score = 0, size = 72, darkMode }) {
  const r = (size - 10) / 2;
  const c = 2 * Math.PI * r;
  const color = score >= 75 ? '#10b981' : score >= 55 ? '#f59e0b' : score >= 35 ? '#f97316' : '#ef4444';
  return (
    <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke={darkMode ? '#334155' : '#e2e8f0'} strokeWidth="6" fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth="6" fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c - (Math.max(0, Math.min(100, score)) / 100) * c} className="transition-all duration-700" />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-bold" style={{ color, fontSize: size / 4 }}>{score}%</span>
    </div>
  );
}

const VERDICT_TONE = { 'Strong fit': 'green', 'Good fit': 'blue', 'Partial fit': 'amber', 'Weak fit': 'red' };
export function VerdictChip({ verdict, darkMode }) {
  return <Chip tone={VERDICT_TONE[verdict] || 'slate'} darkMode={darkMode}>{verdict}</Chip>;
}
