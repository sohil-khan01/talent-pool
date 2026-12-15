import { useState } from 'react';
import { HiEye } from 'react-icons/hi2';
import { aiAPI } from '../../utils/api';
import { useAiTask } from './aiHooks';
import { AiTitle, AiNotice, ErrorNotice, AiButton, Skeleton } from './AiKit';
import { surface, muted } from './aiStyles';

const TONES = [
  { id: 'friendly', label: 'Friendly' },
  { id: 'formal', label: 'Formal' },
  { id: 'concise', label: 'Short & direct' },
];
const IDEAS = ['Invite for an interview next week', 'Send online test details', 'Follow up on a pending application', 'Politely reject after interview', 'Congratulate and share the next steps'];

/** Write a one-line request, get a ready email. The body keeps {{name}} so each candidate gets their own name. */
export function EmailDrafter({ onApply, darkMode }) {
  const [instruction, setInstruction] = useState('');
  const [tone, setTone] = useState('friendly');
  const [jobTitle, setJobTitle] = useState('');
  const task = useAiTask();
  const d = task.data;
  const draft = () => task.run(() => aiAPI.draftEmail({ instruction, tone, jobTitle }));
  const field = `w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 ${darkMode ? 'bg-slate-700 border-slate-600 text-white placeholder-slate-400' : 'bg-white border-slate-300 text-slate-800 placeholder-slate-400'}`;
  return (
    <div className={`mb-6 rounded-xl border p-4 ${darkMode ? 'bg-slate-900/50 border-violet-900/50' : 'bg-gradient-to-br from-violet-50 to-blue-50 border-violet-100'}`} data-testid="email-drafter">
      <AiTitle parsedBy={d?.parsedBy} cached={d?.cached} darkMode={darkMode}>Write with AI</AiTitle>
      <p className={`text-xs mt-1 mb-3 ${muted(darkMode)}`}>Say what the email is for. The AI writes it, you edit and send.</p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
        <input
          aria-label="What should the email say"
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && instruction.trim().length >= 4 && !task.loading) draft(); }}
          maxLength={500}
          placeholder="e.g. invite for interview next week"
          className={`${field} sm:col-span-2`}
        />
        <select aria-label="Tone" value={tone} onChange={(e) => setTone(e.target.value)} className={`${field} cursor-pointer`}>
          {TONES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
      </div>
      <div className="flex flex-wrap gap-2 mb-3">
        {IDEAS.map((i) => (
          <button key={i} type="button" onClick={() => setInstruction(i)} className={`px-3 py-1 rounded-full text-xs border cursor-pointer ${darkMode ? 'border-slate-600 text-slate-300 hover:bg-slate-700' : 'border-slate-200 bg-white text-slate-600 hover:border-violet-300'}`}>{i}</button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <input aria-label="Job title (optional)" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} maxLength={80} placeholder="Job title (optional)" className={`${field} sm:max-w-[220px]`} />
        <AiButton onClick={draft} loading={task.loading} disabled={instruction.trim().length < 4} darkMode={darkMode}>Draft email</AiButton>
      </div>
      <div className="mt-3 space-y-3">
        <ErrorNotice message={task.error} darkMode={darkMode} />
        {task.loading && !d && <Skeleton lines={3} darkMode={darkMode} />}
        {d && (
          <>
            <AiNotice note={d.aiNote} darkMode={darkMode} />
            <div>
              <p className={`text-xs font-semibold mb-1.5 ${muted(darkMode)}`}>Subject ideas (click one)</p>
              <div className="flex flex-wrap gap-2">
                {d.subjects.map((s) => (
                  <button key={s} type="button" onClick={() => onApply({ subject: s })} className={`px-3 py-1.5 rounded-lg text-xs text-left border cursor-pointer ${darkMode ? 'border-slate-600 text-slate-200 hover:bg-slate-700' : 'border-slate-200 bg-white text-slate-700 hover:border-violet-300'}`}>{s}</button>
                ))}
              </div>
            </div>
            <AiButton size="sm" variant="secondary" darkMode={darkMode} onClick={() => onApply({ subject: d.subjects[0], body: d.body })}>Use this draft</AiButton>
          </>
        )}
      </div>
    </div>
  );
}

/** Shows the email exactly as one recipient will read it. */
export function EmailPreview({ subject, body, name, darkMode }) {
  if (!body.trim()) return null;
  const personal = (t) => t.replace(/\{\{\s*name\s*\}\}/gi, name || 'there');
  return (
    <div className={`mt-4 rounded-xl border p-4 ${surface(darkMode)}`} data-testid="email-preview">
      <p className={`flex items-center gap-1.5 text-xs font-semibold mb-2 ${muted(darkMode)}`}>
        <HiEye className="w-4 h-4" />
        Preview{name ? ` for ${name}` : ''}
      </p>
      {subject.trim() && <p className={`text-sm font-semibold mb-2 ${darkMode ? 'text-white' : 'text-slate-800'}`}>{personal(subject)}</p>}
      <p className={`text-sm whitespace-pre-wrap ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>{personal(body)}</p>
    </div>
  );
}
