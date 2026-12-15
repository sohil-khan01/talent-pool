import { useEffect, useState } from 'react';
import { HiBriefcase, HiChatBubbleLeftRight, HiUserCircle } from 'react-icons/hi2';
import { aiAPI, searchAPI } from '../../utils/api';
import { useAiTask } from './aiHooks';
import { AiTitle, AiNotice, ErrorNotice, Skeleton, Chip, PointList, ScoreRing, AiButton, SourceBadge } from './AiKit';
import { surface, muted, strong } from './aiStyles';
import { InsightPanel } from './RadarAi';

/** What the AI understood from the job description. */
export function JdAnalysisCard({ jdId, darkMode }) {
  const task = useAiTask();
  const { run } = task;
  useEffect(() => { run(() => aiAPI.jdAnalysis({ jdId })); }, [jdId, run]);
  const d = task.data;
  return (
    <div className={`rounded-xl border shadow-sm p-5 ${surface(darkMode)}`} data-testid="jd-analysis">
      <div className="flex items-center justify-between gap-3 mb-4">
        <AiTitle parsedBy={d?.parsedBy} cached={d?.cached} darkMode={darkMode}>AI job analysis</AiTitle>
        {d && <Chip tone="violet" darkMode={darkMode}>{d.seniority}</Chip>}
      </div>
      {task.loading && !d && <Skeleton lines={5} darkMode={darkMode} />}
      <ErrorNotice message={task.error} darkMode={darkMode} />
      {d && (
        <div className="space-y-4">
          <AiNotice note={d.aiNote} darkMode={darkMode} />
          <p className={`text-sm ${strong(darkMode)}`}>{d.summary}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <h5 className={`text-xs font-semibold uppercase tracking-wide mb-2 ${muted(darkMode)}`}>Must have</h5>
              <div className="flex flex-wrap gap-1.5">
                {d.mustHave.length ? d.mustHave.map((s) => <Chip key={s} tone="blue" darkMode={darkMode}>{s}</Chip>) : <span className={`text-xs ${muted(darkMode)}`}>None named</span>}
              </div>
            </div>
            <div>
              <h5 className={`text-xs font-semibold uppercase tracking-wide mb-2 ${muted(darkMode)}`}>Good to have</h5>
              <div className="flex flex-wrap gap-1.5">
                {d.niceToHave.length ? d.niceToHave.map((s) => <Chip key={s} tone="slate" darkMode={darkMode}>{s}</Chip>) : <span className={`text-xs ${muted(darkMode)}`}>None named</span>}
              </div>
            </div>
          </div>
          {d.clarityIssues.length > 0 && (
            <div>
              <h5 className={`text-xs font-semibold uppercase tracking-wide mb-2 ${muted(darkMode)}`}>Improve this job description</h5>
              <PointList items={d.clarityIssues} kind="bad" darkMode={darkMode} />
            </div>
          )}
          {d.interviewQuestions.length > 0 && (
            <div>
              <h5 className={`text-xs font-semibold uppercase tracking-wide mb-2 ${muted(darkMode)}`}>Suggested interview questions</h5>
              <ol className={`list-decimal pl-5 space-y-1 text-sm ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                {d.interviewQuestions.map((q, i) => <li key={i}>{q}</li>)}
              </ol>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Best candidates for the saved job description, best first. */
export function MatchList({ jdId, onView, onMessage, darkMode }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(null);
  useEffect(() => {
    let alive = true;
    searchAPI.byJDId(jdId)
      .then((data) => { if (alive) setRows((Array.isArray(data) ? data : data?.candidates || []).slice(0, 10)); })
      .catch((e) => { if (alive) setError(e.message || 'Could not load matches'); });
    return () => { alive = false; };
  }, [jdId]);
  const jd = { jdId };
  return (
    <div className={`rounded-xl border shadow-sm p-5 ${surface(darkMode)}`} data-testid="jd-matches">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <HiBriefcase className="w-5 h-5 text-blue-500" />
          <h3 className={`text-base font-bold ${strong(darkMode)}`}>Best matching candidates</h3>
        </div>
        {rows && <SourceBadge parsedBy="rules" darkMode={darkMode} />}
      </div>
      {!rows && !error && <Skeleton lines={5} darkMode={darkMode} />}
      <ErrorNotice message={error} darkMode={darkMode} />
      {rows && rows.length === 0 && <p className={`text-sm ${muted(darkMode)}`}>No candidates yet. Upload resumes first, then they appear here.</p>}
      <div className="space-y-3">
        {rows?.map((c, i) => (
          <div key={c.candidateId} className={`rounded-xl border p-4 ${darkMode ? 'border-slate-700' : 'border-slate-200'}`}>
            <div className="flex items-center gap-4">
              <span className={`w-6 text-center text-sm font-bold ${muted(darkMode)}`}>{i + 1}</span>
              <ScoreRing score={c.score} size={56} darkMode={darkMode} />
              <div className="min-w-0 flex-1">
                <p className={`font-semibold truncate ${strong(darkMode)}`}>{c.name}</p>
                <p className={`text-xs truncate ${muted(darkMode)}`}>{c.title || 'No title'}{c.totalExperienceYears ? ` · ${c.totalExperienceYears} yrs` : ''}</p>
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {c.matchedSkills.slice(0, 5).map((s) => <Chip key={s} tone="green" darkMode={darkMode}>{s}</Chip>)}
                  {c.missingSkills.slice(0, 3).map((s) => <Chip key={s} tone="red" darkMode={darkMode}>{s}</Chip>)}
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <AiButton size="sm" variant="secondary" darkMode={darkMode} onClick={() => onView(c.candidateId)}><HiUserCircle className="w-4 h-4" />Profile</AiButton>
                <AiButton size="sm" variant="secondary" darkMode={darkMode} onClick={() => onMessage(c.candidateId)}><HiChatBubbleLeftRight className="w-4 h-4" />Message</AiButton>
                <AiButton size="sm" onClick={() => setOpen(open === c.candidateId ? null : c.candidateId)}>{open === c.candidateId ? 'Hide' : 'Why?'}</AiButton>
              </div>
            </div>
            {open === c.candidateId && <InsightPanel candidateId={c.candidateId} jd={jd} darkMode={darkMode} />}
          </div>
        ))}
      </div>
    </div>
  );
}
