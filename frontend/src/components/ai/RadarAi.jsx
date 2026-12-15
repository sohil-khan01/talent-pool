import { useEffect } from 'react';
import { HiXMark, HiTrophy } from 'react-icons/hi2';
import { aiAPI } from '../../utils/api';
import { useAiTask } from './aiHooks';
import { AiTitle, AiNotice, ErrorNotice, Skeleton, Chip, PointList, ScoreRing, VerdictChip, AiButton } from './AiKit';
import { surface, muted, strong } from './aiStyles';

/** "Why is this candidate a fit?" for one candidate and one job. Loads when it opens. */
export function InsightPanel({ candidateId, jd, darkMode }) {
  const task = useAiTask();
  const { run } = task;
  const jdKey = JSON.stringify(jd);
  useEffect(() => { run(() => aiAPI.explainMatch(candidateId, jd)); }, [candidateId, jdKey, run]); // eslint-disable-line react-hooks/exhaustive-deps
  const d = task.data;
  return (
    <div className={`mt-4 rounded-xl border p-4 ${darkMode ? 'bg-slate-900/60 border-violet-900/50' : 'bg-violet-50/50 border-violet-100'}`} data-testid="insight-panel">
      <div className="flex items-center justify-between gap-3 mb-3">
        <AiTitle parsedBy={d?.parsedBy} cached={d?.cached} darkMode={darkMode}>AI insight</AiTitle>
        {d && <VerdictChip verdict={d.verdict} darkMode={darkMode} />}
      </div>
      {task.loading && !d && <Skeleton lines={4} darkMode={darkMode} />}
      <ErrorNotice message={task.error} darkMode={darkMode} />
      {d && (
        <div className="space-y-3">
          <AiNotice note={d.aiNote} darkMode={darkMode} />
          <p className={`text-sm font-medium ${strong(darkMode)}`}>{d.headline}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <h5 className={`text-xs font-semibold uppercase tracking-wide mb-2 ${muted(darkMode)}`}>Strengths</h5>
              <PointList items={d.strengths} kind="good" darkMode={darkMode} empty="Nothing stands out." />
            </div>
            <div>
              <h5 className={`text-xs font-semibold uppercase tracking-wide mb-2 ${muted(darkMode)}`}>Gaps</h5>
              <PointList items={d.gaps} kind="bad" darkMode={darkMode} empty="No gaps found." />
            </div>
          </div>
          {d.interviewFocus?.length > 0 && (
            <div>
              <h5 className={`text-xs font-semibold uppercase tracking-wide mb-2 ${muted(darkMode)}`}>Ask in the interview</h5>
              <ul className={`list-disc pl-5 space-y-1 text-sm ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                {d.interviewFocus.map((q, i) => <li key={i}>{q}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Side-by-side comparison of 2-3 candidates with the AI's recommendation. */
export function CompareModal({ candidateIds, jd, onClose, onView, darkMode }) {
  const task = useAiTask();
  const { run } = task;
  const key = candidateIds.join(',') + JSON.stringify(jd);
  useEffect(() => { run(() => aiAPI.compare(candidateIds, jd)); }, [key, run]); // eslint-disable-line react-hooks/exhaustive-deps
  const d = task.data;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label="Compare candidates">
      <div className={`w-full sm:max-w-4xl max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border shadow-2xl ${surface(darkMode)}`} onClick={(e) => e.stopPropagation()}>
        <div className={`sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 border-b ${surface(darkMode)}`}>
          <AiTitle parsedBy={d?.parsedBy} cached={d?.cached} darkMode={darkMode}>Compare candidates</AiTitle>
          <button onClick={onClose} aria-label="Close" className={`p-1.5 rounded-lg cursor-pointer ${darkMode ? 'hover:bg-slate-700 text-slate-300' : 'hover:bg-slate-100 text-slate-500'}`}><HiXMark className="w-5 h-5" /></button>
        </div>
        <div className="p-5 space-y-5">
          {task.loading && !d && <Skeleton lines={6} darkMode={darkMode} />}
          <ErrorNotice message={task.error} darkMode={darkMode} />
          {d && (
            <>
              <AiNotice note={d.aiNote} darkMode={darkMode} />
              <div className={`grid gap-4 ${d.candidates.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
                {d.candidates.map((c) => (
                  <div key={c.candidateId} className={`rounded-xl border p-4 ${c.rank === 1 ? (darkMode ? 'border-green-700 bg-green-900/10' : 'border-green-300 bg-green-50/50') : surface(darkMode)}`}>
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="min-w-0">
                        {c.rank === 1 && <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-600 mb-1"><HiTrophy className="w-3.5 h-3.5" />Best match</span>}
                        <h4 className={`font-bold truncate ${strong(darkMode)}`}>{c.name}</h4>
                        <p className={`text-xs truncate ${muted(darkMode)}`}>{c.title || 'No title'}{c.totalExperienceYears ? ` · ${c.totalExperienceYears} yrs` : ''}</p>
                      </div>
                      <ScoreRing score={c.score} size={56} darkMode={darkMode} />
                    </div>
                    <p className={`text-sm mb-3 ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>{c.reason}</p>
                    <div className="flex flex-wrap gap-1.5 mb-2">{c.matchedSkills.map((s) => <Chip key={s} tone="green" darkMode={darkMode}>{s}</Chip>)}</div>
                    <div className="flex flex-wrap gap-1.5 mb-3">{c.missingSkills.map((s) => <Chip key={s} tone="red" darkMode={darkMode}>{s}</Chip>)}</div>
                    <AiButton size="sm" variant="secondary" darkMode={darkMode} onClick={() => onView(c.candidateId)}>View profile</AiButton>
                  </div>
                ))}
              </div>
              <div className={`rounded-xl border p-4 ${darkMode ? 'bg-slate-900/60 border-violet-900/50' : 'bg-violet-50/50 border-violet-100'}`}>
                <h5 className={`text-xs font-semibold uppercase tracking-wide mb-1 ${muted(darkMode)}`}>Recommendation</h5>
                <p className={`text-sm ${strong(darkMode)}`}>{d.recommendation}</p>
                {d.tradeoffs?.length > 0 && (
                  <ul className={`list-disc pl-5 mt-2 space-y-1 text-sm ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                    {d.tradeoffs.map((t, i) => <li key={i}>{t}</li>)}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
