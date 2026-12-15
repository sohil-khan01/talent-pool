import { useEffect, useState } from 'react';
import { HiChevronDown, HiChevronUp, HiClock } from 'react-icons/hi2';
import { aiAPI } from '../../utils/api';
import { useAiTask } from './aiHooks';
import { AiTitle, AiNotice, ErrorNotice, AiButton, Chip, Skeleton, PointList } from './AiKit';
import { surface, muted, strong } from './aiStyles';

const BAR = {
  applied: 'bg-slate-400', screening: 'bg-blue-500', online_test: 'bg-amber-500',
  interview: 'bg-violet-500', selected: 'bg-green-500', rejected: 'bg-red-400',
};

/**
 * Funnel numbers, the slowest stage and anyone waiting too long. Rule-based and free, so it refreshes on its own
 * whenever the board changes (`signature` changes after a card is moved).
 */
export function PipelineHealthBar({ jobId, signature, darkMode }) {
  const [open, setOpen] = useState(false);
  const task = useAiTask();
  const { run } = task;
  useEffect(() => {
    const timer = setTimeout(() => run(() => aiAPI.pipelineHealth(jobId)), 700);   // let the stage change reach the server first
    return () => clearTimeout(timer);
  }, [jobId, signature, run]);
  const d = task.data;
  if (task.error && !d) return <div className="px-3 pb-2"><ErrorNotice message={task.error} darkMode={darkMode} /></div>;
  if (!d) return <div className="px-3 pb-2"><Skeleton lines={1} darkMode={darkMode} /></div>;
  const max = Math.max(1, ...d.stages.map((s) => s.count));
  return (
    <div className={`mx-2 sm:mx-3 mt-2 rounded-xl border ${surface(darkMode)}`} data-testid="pipeline-health">
      <button type="button" onClick={() => setOpen((v) => !v)} className="w-full flex items-center justify-between gap-3 px-3 py-2 cursor-pointer" aria-expanded={open}>
        <span className="flex items-center gap-2 min-w-0">
          <AiTitle darkMode={darkMode}>Pipeline health</AiTitle>
          <span className={`hidden sm:inline text-xs truncate ${muted(darkMode)}`}>{d.suggestions[0]}</span>
        </span>
        <span className="flex items-center gap-2 flex-shrink-0">
          {d.stuck.length > 0 && <Chip tone="amber" darkMode={darkMode}><HiClock className="w-3 h-3" />{d.stuck.length} waiting 7+ days</Chip>}
          <Chip tone="green" darkMode={darkMode}>{d.selectionRate}% selected</Chip>
          {open ? <HiChevronUp className={`w-4 h-4 ${muted(darkMode)}`} /> : <HiChevronDown className={`w-4 h-4 ${muted(darkMode)}`} />}
        </span>
      </button>
      {open && (
        <div className={`px-3 pb-3 pt-1 border-t grid grid-cols-1 lg:grid-cols-3 gap-4 ${darkMode ? 'border-slate-700' : 'border-slate-100'}`}>
          <div className="space-y-1.5">
            {d.stages.map((s) => (
              <div key={s.stage} className="flex items-center gap-2 text-xs">
                <span className={`w-20 flex-shrink-0 ${muted(darkMode)}`}>{s.label}</span>
                <div className={`flex-1 h-2 rounded-full ${darkMode ? 'bg-slate-700' : 'bg-slate-100'}`}>
                  <div className={`h-2 rounded-full ${BAR[s.stage]}`} style={{ width: `${(s.count / max) * 100}%` }} />
                </div>
                <span className={`w-5 text-right font-semibold ${strong(darkMode)}`}>{s.count}</span>
              </div>
            ))}
          </div>
          <div>
            <h5 className={`text-xs font-semibold uppercase tracking-wide mb-2 ${muted(darkMode)}`}>What to do</h5>
            <PointList items={d.suggestions} kind="good" darkMode={darkMode} />
          </div>
          <div>
            <h5 className={`text-xs font-semibold uppercase tracking-wide mb-2 ${muted(darkMode)}`}>Waiting too long</h5>
            {d.stuck.length === 0 ? <p className={`text-xs ${muted(darkMode)}`}>Nobody is stuck.</p> : (
              <ul className="space-y-1">
                {d.stuck.slice(0, 5).map((s) => (
                  <li key={s.candidateId} className={`text-xs flex justify-between gap-2 ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                    <span className="truncate">{s.name}</span>
                    <span className={`flex-shrink-0 ${muted(darkMode)}`}>{s.stageLabel} · {s.days}d</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** On-demand AI note for one candidate on the board (summary, what to do next, risks). */
export function PipelineInsightBlock({ jobId, candidateId, darkMode }) {
  const task = useAiTask();
  const d = task.data;
  return (
    <div className={`mb-3 rounded-xl border p-3 ${darkMode ? 'bg-slate-900/60 border-violet-900/50' : 'bg-violet-50/60 border-violet-100'}`} data-testid="pipeline-insight">
      <div className="flex items-center justify-between gap-2 mb-2">
        <AiTitle parsedBy={d?.parsedBy} cached={d?.cached} darkMode={darkMode}>AI insight</AiTitle>
        {!d && <AiButton size="sm" loading={task.loading} disabled={!jobId} onClick={() => task.run(() => aiAPI.pipelineInsight(jobId, candidateId))}>Analyse</AiButton>}
      </div>
      {!jobId && <p className={`text-xs ${muted(darkMode)}`}>Select a job to get an insight.</p>}
      <ErrorNotice message={task.error} darkMode={darkMode} />
      {d && (
        <div className="space-y-2">
          <AiNotice note={d.aiNote} darkMode={darkMode} />
          <p className={`text-sm ${strong(darkMode)}`}>{d.summary}</p>
          <p className={`text-sm ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}><span className="font-semibold">Next step: </span>{d.nextStep}</p>
          {d.risks?.length > 0 && <PointList items={d.risks} kind="bad" darkMode={darkMode} />}
        </div>
      )}
    </div>
  );
}
