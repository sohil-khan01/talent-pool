import { aiAPI } from '../../utils/api';
import { useAiTask } from './aiHooks';
import { AiTitle, AiNotice, ErrorNotice, AiButton, Chip } from './AiKit';
import { muted } from './aiStyles';

/**
 * "Tailor this resume to the job" bar above the resume preview.
 * The AI may only reword and reorder what is already in the candidate's resume; keywords the resume lacks
 * are listed, never added.
 */
export function TailorBar({ candidateId, jdId, tailored, onTailored, showTailored, onShowTailored, darkMode }) {
  const task = useAiTask();
  const d = tailored;
  const run = async () => {
    const result = await task.run(() => aiAPI.tailorResume(candidateId, { jdId }));
    if (result) { onTailored(result); onShowTailored(true); }
  };
  return (
    <div className={`mb-4 rounded-xl border p-4 ${darkMode ? 'bg-slate-900/60 border-violet-900/50' : 'bg-gradient-to-br from-violet-50 to-blue-50 border-violet-100'}`} data-testid="tailor-bar">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AiTitle parsedBy={d?.parsedBy} cached={d?.cached} darkMode={darkMode}>Tailor to the job</AiTitle>
        {!d ? (
          <AiButton size="sm" onClick={run} loading={task.loading} disabled={!jdId} darkMode={darkMode}>Tailor with AI</AiButton>
        ) : (
          <div className={`inline-flex rounded-lg p-0.5 text-xs font-semibold ${darkMode ? 'bg-slate-700' : 'bg-white border border-slate-200'}`} role="group" aria-label="Which version to show">
            <button type="button" onClick={() => onShowTailored(false)} className={`px-3 py-1.5 rounded-md cursor-pointer ${!showTailored ? 'bg-slate-800 text-white' : darkMode ? 'text-slate-300' : 'text-slate-600'}`}>Original</button>
            <button type="button" onClick={() => onShowTailored(true)} className={`px-3 py-1.5 rounded-md cursor-pointer ${showTailored ? 'bg-gradient-to-r from-violet-600 to-blue-600 text-white' : darkMode ? 'text-slate-300' : 'text-slate-600'}`}>Tailored</button>
          </div>
        )}
      </div>
      {!jdId && <p className={`text-xs mt-2 ${muted(darkMode)}`}>Select a job description first.</p>}
      <div className="mt-3 space-y-2">
        <ErrorNotice message={task.error} darkMode={darkMode} />
        {d && (
          <>
            <AiNotice note={d.aiNote} darkMode={darkMode} />
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className={`font-semibold ${muted(darkMode)}`}>ATS keyword match</span>
              <Chip tone="slate" darkMode={darkMode}>before {d.ats.before}%</Chip>
              <span className={muted(darkMode)}>→</span>
              <Chip tone={d.ats.after >= d.ats.before ? 'green' : 'amber'} darkMode={darkMode}>after {d.ats.after}%</Chip>
            </div>
            {d.ats.missingFromResume.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className={`font-semibold ${muted(darkMode)}`}>Not in this resume</span>
                {d.ats.missingFromResume.map((k) => <Chip key={k} tone="red" darkMode={darkMode}>{k}</Chip>)}
              </div>
            )}
            {d.note && <p className={`text-xs ${muted(darkMode)}`}>{d.note}</p>}
          </>
        )}
      </div>
    </div>
  );
}
