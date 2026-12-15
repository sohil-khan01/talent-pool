import { useState, useEffect, useRef } from 'react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import {
  HiMagnifyingGlass, HiBriefcase, HiClock, HiMapPin,
  HiEnvelope, HiPhone, HiXMark, HiSparkles,
  HiFunnel, HiDocumentText, HiChevronDown, HiChevronRight,
} from 'react-icons/hi2';
import { InlineLoader } from './PageLoader';
import { jdAPI, handleAPIError, pipelineAPI, candidatesAPI, testResultsAPI, interviewScheduleAPI, searchAPI } from '../utils/api';
import { PipelineHealthBar, PipelineInsightBlock } from './ai/PipelineAi';
import { toast } from '../utils/toast';

// ─── Constants ────────────────────────────────────────────────────────────────
const COLUMNS = {
  applied:     { id: 'applied',     title: 'Applied',     gradient: 'from-blue-500 to-blue-600',     lightBorder: 'border-blue-100',   badge: 'bg-blue-100 text-blue-700 ring-1 ring-blue-200',          dot: 'bg-blue-500',   glow: 'shadow-blue-100',    dropBg: 'bg-blue-50/80'   },
  screening:   { id: 'screening',   title: 'Screening',   gradient: 'from-amber-400 to-orange-500',  lightBorder: 'border-amber-100',  badge: 'bg-amber-100 text-amber-700 ring-1 ring-amber-200',       dot: 'bg-amber-500',  glow: 'shadow-amber-100',   dropBg: 'bg-amber-50/80'  },
  online_test: { id: 'online_test', title: 'Online Test', gradient: 'from-cyan-500 to-teal-600',     lightBorder: 'border-cyan-100',   badge: 'bg-cyan-100 text-cyan-700 ring-1 ring-cyan-200',          dot: 'bg-cyan-500',   glow: 'shadow-cyan-100',    dropBg: 'bg-cyan-50/80'   },
  interview:   { id: 'interview',   title: 'Interview',   gradient: 'from-violet-500 to-purple-600', lightBorder: 'border-violet-100', badge: 'bg-violet-100 text-violet-700 ring-1 ring-violet-200',    dot: 'bg-violet-500', glow: 'shadow-violet-100',  dropBg: 'bg-violet-50/80' },
  selected:    { id: 'selected',    title: 'Selected',    gradient: 'from-emerald-500 to-green-600', lightBorder: 'border-emerald-100',badge: 'bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200', dot: 'bg-emerald-500',glow: 'shadow-emerald-100', dropBg: 'bg-emerald-50/80'},
  rejected:    { id: 'rejected',    title: 'Rejected',    gradient: 'from-rose-400 to-red-500',      lightBorder: 'border-rose-100',   badge: 'bg-rose-100 text-rose-600 ring-1 ring-rose-200',          dot: 'bg-rose-400',   glow: 'shadow-rose-100',    dropBg: 'bg-rose-50/80'   },
};
const COLUMN_ORDER = ['applied','screening','online_test','interview','selected','rejected'];
const EMPTY_PIPELINE    = { applied:[], screening:[], online_test:[], interview:[], selected:[], rejected:[] };
const PIPELINE_STORAGE_KEY = 'hp_pipeline_';

const COLUMN_AVATAR = {
  applied:     ['from-blue-400 to-blue-600',    'shadow-blue-200'],
  screening:   ['from-amber-400 to-orange-500', 'shadow-amber-200'],
  online_test: ['from-cyan-500 to-teal-600',    'shadow-cyan-200'],
  interview:   ['from-violet-400 to-purple-600','shadow-violet-200'],
  selected:    ['from-emerald-400 to-green-600','shadow-emerald-200'],
  rejected:    ['from-rose-400 to-red-500',     'shadow-rose-200'],
};
const COLUMN_SCORE = {
  applied:     'text-blue-600 bg-blue-50 ring-blue-200',
  screening:   'text-amber-600 bg-amber-50 ring-amber-200',
  online_test: 'text-cyan-600 bg-cyan-50 ring-cyan-200',
  interview:   'text-violet-600 bg-violet-50 ring-violet-200',
  selected:    'text-emerald-600 bg-emerald-50 ring-emerald-200',
  rejected:    'text-rose-500 bg-rose-50 ring-rose-200',
};

const getAvatar   = (id) => COLUMN_AVATAR[id] || COLUMN_AVATAR.applied;
const getInitials = (n)  => (n||'NA').split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase();
const scoreColor  = (id) => COLUMN_SCORE[id]  || COLUMN_SCORE.applied;

// ─── Candidate Detail Modal ───────────────────────────────────────────────────
const CandidateModal = ({ candidate, column, onClose, darkMode, jobId }) => {
  const [downloading, setDownloading] = useState(false);
  if (!candidate) return null;

  const handleDownload = async (e) => {
    e.stopPropagation();
    if (downloading) return;
    setDownloading(true);
    try { await candidatesAPI.downloadResume(candidate._backendId); }
    catch (err) { toast.error(handleAPIError(err)); }
    finally { setDownloading(false); }
  };

  const [grad, shadow] = getAvatar(column.id);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
      <div
        className={`relative w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col
          ${darkMode ? 'bg-slate-800' : 'bg-white'}`}
        onClick={e => e.stopPropagation()}
      >
        {/* Mobile drag handle */}
        <div className="sm:hidden flex justify-center pt-3 pb-1 flex-shrink-0">
          <div className={`w-10 h-1 rounded-full ${darkMode ? 'bg-slate-600' : 'bg-slate-300'}`} />
        </div>

        <div className={`h-1 w-full bg-gradient-to-r ${column.gradient} flex-shrink-0`} />

        <div className="overflow-y-auto flex-1 p-5">
          {/* Close */}
          <button onClick={onClose}
            className={`absolute top-5 right-4 p-1.5 rounded-lg cursor-pointer ${darkMode ? 'hover:bg-slate-700 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}>
            <HiXMark className="w-5 h-5" />
          </button>

          {/* Avatar + name */}
          <div className="flex items-center gap-3 mb-4 pr-8">
            <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-gradient-to-br ${grad} ${shadow} shadow-md flex items-center justify-center text-white font-bold text-base sm:text-lg flex-shrink-0`}>
              {getInitials(candidate.name)}
            </div>
            <div className="min-w-0">
              <h3 className={`font-bold text-base sm:text-lg truncate leading-tight ${darkMode ? 'text-white' : 'text-slate-800'}`}>{candidate.name}</h3>
              <p className={`text-xs truncate ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>{candidate.role}</p>
              <span className={`inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full text-xs font-medium ${column.badge}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${column.dot}`} />{column.title}
              </span>
            </div>
          </div>

          {/* Match score */}
          <div className={`flex items-center justify-between p-3 rounded-xl mb-3 ${darkMode ? 'bg-slate-700' : 'bg-slate-50'}`}>
            <span className="flex items-center gap-2">
              <HiSparkles className="w-4 h-4 text-amber-500" />
              <span className={`text-sm font-medium ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>Match Score</span>
            </span>
            <span className={`px-3 py-1 rounded-full text-sm font-bold ring-1 ${scoreColor(column.id)}`}>{candidate.score}%</span>
          </div>

          {/* Info grid */}
          <div className="grid grid-cols-2 gap-2 mb-3">
            {[[HiBriefcase,`${candidate.exp} yr${candidate.exp!==1?'s':''} exp`],[HiMapPin,candidate.location],[HiEnvelope,candidate.email],[HiPhone,candidate.phone]]
              .map(([Icon, val], i) => (
              <div key={i} className={`flex items-center gap-2 p-2.5 rounded-xl text-xs ${darkMode ? 'bg-slate-700 text-slate-300' : 'bg-slate-50 text-slate-600'}`}>
                <Icon className="w-3.5 h-3.5 flex-shrink-0 opacity-60" />
                <span className="truncate">{val}</span>
              </div>
            ))}
          </div>

          {/* Tags */}
          {(candidate.tags||[]).length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-3">
              {candidate.tags.map(tag => (
                <span key={tag} className={`px-2.5 py-1 rounded-full text-xs font-medium ${darkMode ? 'bg-slate-700 text-slate-300' : 'bg-slate-100 text-slate-600'}`}>{tag}</span>
              ))}
            </div>
          )}

          {/* AI insight: summary, next step and risks for this candidate and job */}
          <PipelineInsightBlock jobId={jobId} candidateId={candidate._backendId} darkMode={darkMode} />

          {/* Download */}
          <button onClick={handleDownload} disabled={downloading}
            className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer
              ${downloading ? 'opacity-50 cursor-not-allowed' : ''}
              ${darkMode ? 'bg-slate-700 hover:bg-slate-600 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'}`}>
            <HiDocumentText className="w-4 h-4" />
            {downloading ? 'Downloading...' : 'Download Resume'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── Exam Review Modal ────────────────────────────────────────────────────────
const ExamModal = ({ result, onClose, darkMode }) => {
  const [details, setDetails] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!result?.resultId) { setLoading(false); return; }
    testResultsAPI.getDetails(result.resultId)
      .then(d => setDetails(Array.isArray(d) ? d : []))
      .catch(() => setDetails([]))
      .finally(() => setLoading(false));
  }, [result?.resultId]);

  if (!result) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/50" onClick={onClose}>
      <div
        className={`w-full sm:max-w-2xl rounded-t-2xl sm:rounded-xl shadow-xl max-h-[92vh] flex flex-col ${darkMode ? 'bg-slate-800' : 'bg-white'}`}
        onClick={e => e.stopPropagation()}
      >
        {/* Mobile handle */}
        <div className="sm:hidden flex justify-center pt-3 pb-1 flex-shrink-0">
          <div className={`w-10 h-1 rounded-full ${darkMode ? 'bg-slate-600' : 'bg-slate-300'}`} />
        </div>

        {/* Header */}
        <div className={`flex items-start justify-between px-4 sm:px-6 py-3 sm:py-4 border-b flex-shrink-0 ${darkMode ? 'border-slate-700' : 'border-slate-200'}`}>
          <div className="pr-6 min-w-0">
            <h3 className={`font-semibold text-base sm:text-lg ${darkMode ? 'text-white' : 'text-slate-800'}`}>Exam Review</h3>
            <p className={`text-xs mt-0.5 truncate ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {result.user?.name || result.candidateName || 'Candidate'}
            </p>
            <div className="flex flex-wrap gap-2 mt-1.5">
              <span className={`text-sm font-bold ${result.passStatus==='PASS'?'text-green-600':'text-red-500'}`}>
                {Number(result.percentageScore).toFixed(1)}%
              </span>
              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${result.passStatus==='PASS'?'bg-green-100 text-green-700':'bg-red-100 text-red-600'}`}>
                {result.passStatus}
              </span>
              <span className="text-xs text-green-600">✓ {result.correctAnswers}</span>
              <span className="text-xs text-red-500">✗ {result.incorrectAnswers}</span>
              <span className={`text-xs ${darkMode?'text-slate-400':'text-slate-400'}`}>— {result.unattemptedQuestions} skipped</span>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-2xl leading-none cursor-pointer flex-shrink-0 mt-0.5">&times;</button>
        </div>

        {/* Body */}
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
            </div>
          ) : details.length === 0 ? (
            <p className={`text-sm text-center py-8 ${darkMode?'text-slate-400':'text-slate-500'}`}>No question details available.</p>
          ) : (
            <div className="space-y-3">
              {details.map((d, idx) => {
                const candOptId = d.candidateAnswer?.optionId;
                const corrOptId = d.correctAnswer?.optionId;
                return (
                  <div key={d.resultDetailId} className={`p-3 rounded-xl border ${darkMode?'bg-slate-700 border-slate-600':'bg-white border-slate-200'}`}>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-start gap-2">
                        <span className={`shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${darkMode?'bg-slate-600 text-slate-300':'bg-slate-100 text-slate-600'}`}>{idx+1}</span>
                        <p className={`text-xs sm:text-sm font-medium ${darkMode?'text-white':'text-slate-800'}`}>{d.question?.questionText||'—'}</p>
                      </div>
                      <span className={`text-xs shrink-0 font-semibold ${d.isCorrect?'text-green-600':candOptId?'text-red-500':'text-slate-400'}`}>
                        {d.isCorrect?`+${d.marksObtained}`:candOptId?'0':'—'}
                      </span>
                    </div>
                    <div className="space-y-1.5 ml-8">
                      <div className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs bg-green-50 border border-green-200 text-green-800">
                        <span className="font-bold shrink-0">{d.correctAnswer?.optionLabel}.</span>
                        <span className="flex-1">{d.correctAnswer?.optionText}</span>
                        <span className="text-green-600 font-bold shrink-0">✓</span>
                      </div>
                      {candOptId && candOptId !== corrOptId && (
                        <div className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs bg-red-50 border border-red-200 text-red-700">
                          <span className="font-bold shrink-0">{d.candidateAnswer?.optionLabel}.</span>
                          <span className="flex-1">{d.candidateAnswer?.optionText}</span>
                          <span className="text-red-500 font-bold shrink-0">✗</span>
                        </div>
                      )}
                      {!candOptId && (
                        <div className={`px-3 py-2 rounded-lg text-xs ${darkMode?'bg-slate-600 text-slate-400':'bg-slate-50 border border-slate-200 text-slate-400'}`}>
                          <span className="italic">Not attempted</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <div className={`mt-4 pt-4 border-t text-xs sm:text-sm font-medium text-center ${darkMode?'border-slate-600 text-slate-300':'border-slate-200 text-slate-700'}`}>
            Total: {result.obtainedMarks} / {result.totalMarks} marks
          </div>
        </div>
      </div>
    </div>
  );
};

// ─── Candidate Card ───────────────────────────────────────────────────────────
const CandidateCard = ({ candidate, index, column, darkMode, onOpen, onSendTestLink, onViewExam }) => {
  const [grad, shadow]            = getAvatar(column.id);
  const [sending, setSending]     = useState(false);
  const [sent, setSent]           = useState(false);
  const [downloading, setDl]      = useState(false);

  const handleSendLink = async (e) => {
    e.stopPropagation();
    if (sending || sent) return;
    setSending(true);
    try { await onSendTestLink(candidate); setSent(true); setTimeout(()=>setSent(false), 4000); }
    catch (_) {}
    setSending(false);
  };

  const handleDownload = async (e) => {
    e.stopPropagation();
    if (downloading) return;
    setDl(true);
    try { await candidatesAPI.downloadResume(candidate._backendId); }
    catch (err) { toast.error(handleAPIError(err)); }
    finally { setDl(false); }
  };

  const hasResult = candidate.testResult === 'PASS' || candidate.testResult === 'FAIL';

  return (
    <Draggable draggableId={candidate.id} index={index}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          style={provided.draggableProps.style}
          onClick={() => !snapshot.isDragging && onOpen(candidate)}
          className={`group relative rounded-xl border p-3 mb-2 cursor-pointer select-none transition-all duration-200
            ${snapshot.isDragging
              ? `shadow-2xl ${column.glow} rotate-1 scale-105 opacity-90`
              : `hover:shadow-md hover:-translate-y-0.5`}
            ${darkMode ? 'bg-slate-700/80 border-slate-600/60 hover:border-slate-500' : 'bg-white border-slate-100 hover:border-slate-200'}
          `}
        >
          <div className={`absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-gradient-to-b ${column.gradient}`} />
          <div className="pl-3">
            {/* Name row */}
            <div className="flex items-start justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${grad} ${shadow} shadow-sm flex items-center justify-center text-white text-xs font-bold flex-shrink-0`}>
                  {getInitials(candidate.name)}
                </div>
                <div className="min-w-0">
                  <p className={`font-semibold text-xs leading-tight truncate ${darkMode?'text-white':'text-slate-800'}`}>{candidate.name}</p>
                  <p className={`text-xs truncate ${darkMode?'text-slate-400':'text-slate-500'}`}>{candidate.role}</p>
                </div>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <span className={`text-xs font-bold px-1.5 py-0.5 rounded-md ring-1 ${scoreColor(column.id)}`}>{candidate.score}%</span>
                <button onClick={handleDownload} disabled={downloading} title="Download Resume"
                  className={`p-1 rounded-md transition-colors cursor-pointer ${downloading?'opacity-50 cursor-not-allowed':''} ${darkMode?'hover:bg-slate-600 text-slate-300':'hover:bg-slate-100 text-slate-600'}`}>
                  {downloading ? '⏳' : '📥'}
                </button>
              </div>
            </div>

            {/* Meta row */}
            <div className={`flex items-center gap-2 text-xs mb-1.5 ${darkMode?'text-slate-400':'text-slate-500'}`}>
              <span className="flex items-center gap-0.5 shrink-0"><HiClock className="w-3 h-3"/>{candidate.exp}y</span>
              <span className="flex items-center gap-0.5 min-w-0"><HiMapPin className="w-3 h-3 shrink-0"/><span className="truncate">{candidate.location}</span></span>
            </div>

            {/* Tags */}
            {(candidate.tags||[]).length > 0 && (
              <div className="flex items-center gap-1 flex-wrap mb-1">
                {candidate.tags.map(tag => (
                  <span key={tag} className={`px-1.5 py-0.5 rounded text-xs ${darkMode?'bg-slate-600 text-slate-300':'bg-slate-100 text-slate-600'}`}>{tag}</span>
                ))}
              </div>
            )}

            {/* Online Test actions */}
            {column.id === 'online_test' && (
              <div className="mt-1.5 flex gap-1.5 flex-wrap" onClick={e=>e.stopPropagation()}>
                {hasResult ? (
                  <button onClick={e=>{e.stopPropagation();onViewExam(candidate);}}
                    className={`px-2 py-0.5 rounded-full text-xs font-bold ring-1 cursor-pointer hover:opacity-80 transition-opacity ${candidate.testResult==='PASS'?'bg-green-100 text-green-700 ring-green-300':'bg-red-100 text-red-600 ring-red-300'}`}>
                    {candidate.testResult==='PASS'?'✓ PASS':'✗ FAIL'}
                  </button>
                ) : (
                  <button onClick={handleSendLink} disabled={sending}
                    className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-all ${sent?'bg-green-100 text-green-700':'bg-cyan-600 text-white hover:bg-cyan-700'} disabled:opacity-60`}>
                    {sending?'⏳':sent?'✓ Sent':'📧 Send Test'}
                  </button>
                )}
              </div>
            )}
          </div>
          <HiChevronRight className={`absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity ${darkMode?'text-slate-500':'text-slate-300'}`} />
        </div>
      )}
    </Draggable>
  );
};

// ─── Pipeline Column ──────────────────────────────────────────────────────────
const PipelineColumn = ({ column, candidates, darkMode, onOpen, onSendTestLink, onViewExam }) => (
  <div className={`flex flex-col rounded-xl overflow-hidden border h-full ${darkMode?'bg-slate-800/60 border-slate-700':`bg-slate-50/80 ${column.lightBorder}`}`}>
    <div className={`bg-gradient-to-r ${column.gradient} px-3 py-2.5 flex items-center justify-between flex-shrink-0`}>
      <div className="flex items-center gap-2">
        <div className="w-2 h-2 rounded-full bg-white/60" />
        <h3 className="text-white font-bold text-xs tracking-wide">{column.title}</h3>
      </div>
      <span className="bg-white/20 text-white text-xs font-bold px-2 py-0.5 rounded-full">{candidates.length}</span>
    </div>
    <Droppable droppableId={column.id}>
      {(provided, snapshot) => (
        <div ref={provided.innerRef} {...provided.droppableProps}
          className={`flex-1 p-2 min-h-[120px] overflow-y-auto transition-colors duration-200 ${snapshot.isDraggingOver ? darkMode ? 'bg-slate-700/50' : column.dropBg : ''}`}>
          {candidates.length === 0 && !snapshot.isDraggingOver && (
            <div className={`flex items-center justify-center h-16 rounded-lg border-2 border-dashed ${darkMode?'border-slate-600 text-slate-600':`${column.lightBorder} text-slate-300`}`}>
              <p className="text-xs">Drop here</p>
            </div>
          )}
          {candidates.map((c,i) => (
            <CandidateCard key={c.id} candidate={c} index={i} column={column} darkMode={darkMode}
              onOpen={onOpen} onSendTestLink={onSendTestLink} onViewExam={onViewExam} />
          ))}
          {provided.placeholder}
        </div>
      )}
    </Droppable>
  </div>
);

// ─── Main Component ───────────────────────────────────────────────────────────
const HiringPipeline = ({ darkMode }) => {
  const [candidates, setCandidates]       = useState({ ...EMPTY_PIPELINE });
  const [search, setSearch]               = useState('');
  const [activeStage, setActiveStage]     = useState('all');
  const [modal, setModal]                 = useState(null);
  const [modalCol, setModalCol]           = useState(null);
  const [sidebarOpen, setSidebarOpen]     = useState(false);
  const [jds, setJds]                     = useState([]);
  const [jdsLoading, setJdsLoading]       = useState(true);
  const [selectedJDId, setSelectedJDId]   = useState('');
  const selectedJDIdRef                   = useRef('');
  const [jdSearching, setJdSearching]     = useState(false);
  const [jdSearchError, setJdSearchError] = useState(null);
  const [mapStatus, setMapStatus]         = useState(null);
  const [examModal, setExamModal]         = useState(null);

  const saveStages = (jdId, pipeline) => {
    try { localStorage.setItem(PIPELINE_STORAGE_KEY + jdId, JSON.stringify(pipeline)); } catch (_) {}
  };
  const loadStages = (jdId) => {
    try { const raw = localStorage.getItem(PIPELINE_STORAGE_KEY + jdId); return raw ? JSON.parse(raw) : null; }
    catch (_) { return null; }
  };

  useEffect(() => {
    jdAPI.getAll()
      .then(d => setJds(Array.isArray(d) ? d : []))
      .catch(() => setJds([]))
      .finally(() => setJdsLoading(false));
  }, []);

  useEffect(() => {
    const cards = candidates.online_test;
    if (!cards?.length) return;
    if (!cards.some(c => !c.testResult && !c._resultChecked)) return;
    testResultsAPI.getAll().then(all => {
      if (!Array.isArray(all) || !all.length) return;
      setCandidates(prev => {
        const enriched = prev.online_test.map(c => {
          if (c.testResult || c._resultChecked) return c;
          const m = all.find(r => String(r.user?.id)===String(c._backendId) || r.user?.email?.toLowerCase()===c.email?.toLowerCase());
          return m ? {...c, testResult:m.passStatus, _resultData:m, _resultChecked:true} : {...c, _resultChecked:true};
        });
        const updated = {...prev, online_test: enriched};
        if (selectedJDIdRef.current) saveStages(selectedJDIdRef.current, updated);
        return updated;
      });
    }).catch(()=>{});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candidates.online_test?.length]);

  const extractJDTitle = (jd) => {
    if (jd.title) return jd.title;
    const content = jd.optimizedJd || jd.originalContent || '';
    const lines = content.split('\n').map(l=>l.replace(/\*+/g,'').trim()).filter(Boolean);
    for (const l of lines) { if (l.length>4 && l.length<80) return l; }
    return `JD #${jd.id}`;
  };

  // Fill every card with its real match score for this JD (cards are created with score 0)
  const enrichScores = async (jdId) => {
    try {
      const rows = await searchAPI.byJDId(jdId);
      const byId = new Map((Array.isArray(rows) ? rows : []).map((r) => [String(r.candidateId), r]));
      setCandidates(prev => {
        const next = {};
        for (const stage of Object.keys(prev)) {
          next[stage] = prev[stage].map(c => {
            const r = byId.get(String(c._backendId));
            return r ? { ...c, score: r.score, exp: r.totalExperienceYears ?? c.exp, tags: (r.matchedSkills || []).slice(0, 3), role: r.title || c.role } : c;
          });
        }
        saveStages(jdId, next);
        return next;
      });
    } catch (e) { console.warn('Match scores unavailable:', e.message); }
  };
  const handleJDSearch = async (jdId) => {
    setSelectedJDId(jdId); selectedJDIdRef.current = jdId;
    setMapStatus(null); setJdSearchError(null);
    if (!jdId) { setCandidates({...EMPTY_PIPELINE}); return; }
    const saved = loadStages(jdId);
    if (saved) setCandidates(saved);
    setJdSearching(true);
    try {
      // Try loading stages from backend first
      try {
        const backendPipeline = await pipelineAPI.getPipelineByJob(jdId);
        if (backendPipeline && Object.values(backendPipeline).some(arr => Array.isArray(arr) && arr.length > 0)) {
          const merged = { ...EMPTY_PIPELINE };
          for (const stage of Object.keys(merged)) {
            // Map backend ONLINE_TEST to frontend online_test
            const backendStageKey = stage === 'online_test' ? 'online_test' : stage;
            if (Array.isArray(backendPipeline[backendStageKey])) {
              merged[stage] = backendPipeline[backendStageKey].map(c => ({
                ...c,
                id: String(c.id || c._backendId),
                _backendId: String(c._backendId || c.id),
                exp: c.exp || 0, score: c.score || 0, tags: c.tags || [],
              }));
            }
          }
          setCandidates(merged);
          saveStages(jdId, merged);
          console.log('✅ Loaded pipeline from backend:', merged);
        }
      } catch (e) { console.warn('Pipeline backend load:', e.message); }

      const all = await candidatesAPI.getAllUnpaged();
      const list = Array.isArray(all) ? all : [];
      if (!list.length) { setJdSearchError('No candidates found. Upload resumes first.'); return; }
      const ids = list.map(c=>String(c.id)).filter(id=>/^[a-f\d]{24}$/i.test(id));
      try {
        await pipelineAPI.mapCandidatesToJD(jdId, ids);
        setMapStatus('success'); setTimeout(()=>setMapStatus(null),3000);
      } catch(e) {
        console.warn('map:', e.message); setMapStatus('error'); setTimeout(()=>setMapStatus(null),3000);
      }
      const newCards = list.map(c=>({ id:String(c.id), _backendId:String(c.id), name:c.name||c.username||'N/A', role:c.title||c.department||'Candidate', email:c.email||'N/A', phone:c.phone||'N/A', location:c.location||'N/A', exp:0, score:0, tags:[] }));
      setCandidates(prev => {
        const existingIds = new Set(Object.values(prev).flat().map(c=>c.id));
        const fresh = newCards.filter(c=>!existingIds.has(c.id));
        const updated = {};
        for (const stage of Object.keys(prev)) {
          updated[stage] = prev[stage].map(c => { const m=newCards.find(n=>n.id===c.id); return m?{...c,name:m.name,email:m.email,phone:m.phone,role:m.role}:c; });
        }
        updated.applied = [...updated.applied, ...fresh];
        saveStages(jdId, updated);
        return updated;
      });
      await enrichScores(jdId);
    } catch(err) { setJdSearchError(handleAPIError(err)); }
    finally { setJdSearching(false); }
  };

  const onDragEnd = async ({ source, destination }) => {
    if (!destination) return;
    if (source.droppableId===destination.droppableId && source.index===destination.index) return;

    const src = [...candidates[source.droppableId]];
    const dst = source.droppableId===destination.droppableId ? src : [...candidates[destination.droppableId]];
    const [moved] = src.splice(source.index,1);
    dst.splice(destination.index,0,moved);
    const updated = {...candidates,[source.droppableId]:src,[destination.droppableId]:dst};

    // Optimistic UI update
    setCandidates(updated);
    saveStages(selectedJDIdRef.current, updated);

    // Persist to backend if a JD is selected
    if (selectedJDIdRef.current && source.droppableId !== destination.droppableId) {
      try {
        // Convert stage name to backend enum format
        const backendStage = destination.droppableId === 'online_test' ? 'ONLINE_TEST' : destination.droppableId.toUpperCase();
        await pipelineAPI.updateStage(
          selectedJDIdRef.current,
          moved._backendId,
          backendStage
        );
        console.log('✅ Stage updated in DB:', { jobId: selectedJDIdRef.current, candidateId: moved._backendId, stage: backendStage });
      } catch (e) {
        console.error('❌ Stage update failed:', e.message);
        // Silently fail — localStorage still has the state
      }
    }
  };

  const openModal = (candidate) => {
    const colId = Object.keys(candidates).find(k=>candidates[k].some(c=>c.id===candidate.id));
    setModal(candidate); setModalCol(COLUMNS[colId]);
  };

  const handleSendTestLink = async (candidate) => {
    const email = candidate.email;
    if (!email||email==='N/A') throw new Error('No email for this candidate');
    let s = null;
    try { s = await interviewScheduleAPI.getByEmail(email); } catch { s = null; }
    if (!s?.interviewId) throw new Error('No active test is scheduled for this candidate. Create one in Online Test → Schedules first.');
    await interviewScheduleAPI.sendTestLink(s.interviewId);
  };

  const handleViewExam = (candidate) => {
    setExamModal(candidate._resultData || { resultId:null, user:{name:candidate.name}, passStatus:candidate.testResult, percentageScore:0, correctAnswers:0, incorrectAnswers:0, unattemptedQuestions:0, obtainedMarks:0, totalMarks:0 });
  };

  const total      = Object.values(candidates).flat().length;
  const filtered   = Object.fromEntries(Object.entries(candidates).map(([k,v])=>[k,v.filter(c=>{
    if (!search) return true;
    const s = search.toLowerCase().trim();
    return c.name?.toLowerCase().includes(s)||c.role?.toLowerCase().includes(s)||c.email?.toLowerCase().includes(s)||c.phone?.toLowerCase().includes(s)||c.location?.toLowerCase().includes(s)||(c.tags||[]).some(t=>t.toLowerCase().includes(s));
  })]));
  const visibleCols = activeStage==='all' ? COLUMN_ORDER.map(id=>COLUMNS[id]) : [COLUMNS[activeStage]];

  // ── Sidebar (shared) ──────────────────────────────────────────────────────
  const SidebarContent = () => (
    <div className="flex flex-col gap-5 p-4 h-full overflow-y-auto">

      {/* Search */}
      <div>
        <label className={`block text-xs font-semibold mb-1.5 tracking-wider ${darkMode?'text-slate-400':'text-slate-500'}`}>SEARCH</label>
        <div className="relative">
          <HiMagnifyingGlass className={`absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 ${darkMode?'text-slate-500':'text-slate-400'}`} />
          <input type="text" placeholder="Name or role..." value={search} onChange={e=>setSearch(e.target.value)}
            className={`w-full pl-8 pr-7 py-2 rounded-lg border text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${darkMode?'bg-slate-800 border-slate-700 text-white placeholder-slate-500':'bg-slate-50 border-slate-200 text-slate-800 placeholder-slate-400'}`}
          />
          {search && <button onClick={()=>setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"><HiXMark className={`w-3.5 h-3.5 ${darkMode?'text-slate-500':'text-slate-400'}`}/></button>}
        </div>
      </div>

      {/* Select JD */}
      <div>
        <label className={`block text-xs font-semibold mb-1.5 tracking-wider ${darkMode?'text-slate-400':'text-slate-500'}`}>
          <span className="flex items-center gap-1"><HiDocumentText className="w-3 h-3"/>SELECT JD</span>
        </label>
        {jdsLoading ? (
          <InlineLoader message="Loading JDs..." darkMode={darkMode} size="sm" />
        ) : jds.length===0 ? (
          <p className={`text-xs ${darkMode?'text-slate-500':'text-slate-400'}`}>No JDs found. Upload one first.</p>
        ) : (
          <div className="relative">
            <HiDocumentText className={`absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none ${darkMode?'text-slate-500':'text-slate-400'}`}/>
            <select value={selectedJDId} onChange={e=>handleJDSearch(e.target.value)}
              className={`w-full pl-8 pr-6 py-2 rounded-lg border text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/40 cursor-pointer appearance-none ${darkMode?'bg-slate-800 border-slate-700 text-white':'bg-slate-50 border-slate-200 text-slate-700'}`}>
              <option value="">Select a JD...</option>
              {jds.map(jd=><option key={jd.id} value={String(jd.id)}>{extractJDTitle(jd)}</option>)}
            </select>
            <HiChevronDown className={`absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 pointer-events-none ${darkMode?'text-slate-500':'text-slate-400'}`}/>
          </div>
        )}
        {jdSearching && (
          <div className="flex items-center gap-1.5 mt-2">
            <div className="w-3 h-3 border border-blue-500 border-t-transparent rounded-full animate-spin"/>
            <span className={`text-xs ${darkMode?'text-slate-400':'text-slate-500'}`}>Mapping candidates...</span>
          </div>
        )}
        {jdSearchError && <p className="text-xs text-red-500 mt-1.5">{jdSearchError}</p>}
        {mapStatus==='success' && <p className="text-xs mt-1.5 text-green-600">✓ Candidates mapped to JD</p>}
        {mapStatus==='error'   && <p className="text-xs mt-1.5 text-amber-500">⚠ Mapping had an issue</p>}
        {selectedJDId && !jdSearching && total>0 && <p className={`text-xs mt-1.5 ${darkMode?'text-slate-500':'text-slate-400'}`}>{total} candidates in pipeline</p>}
      </div>

      {/* Stage filter */}
      <div>
        <label className={`block text-xs font-semibold mb-1.5 tracking-wider ${darkMode?'text-slate-400':'text-slate-500'}`}>
          <span className="flex items-center gap-1"><HiFunnel className="w-3 h-3"/>STAGES</span>
        </label>
        <div className="flex flex-col gap-1">
          <button onClick={()=>{setActiveStage('all');setSidebarOpen(false);}}
            className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium cursor-pointer transition-all ${activeStage==='all'?darkMode?'bg-slate-700 text-white':'bg-slate-800 text-white':darkMode?'hover:bg-slate-800 text-slate-400':'hover:bg-slate-50 text-slate-600'}`}>
            <span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-slate-400"/>All Stages</span>
            <span className={`px-1.5 py-0.5 rounded-full text-xs ${activeStage==='all'?'bg-white/20 text-white':'bg-slate-200 text-slate-600'}`}>{total}</span>
          </button>
          {COLUMN_ORDER.map(id=>{const col=COLUMNS[id]; return (
            <button key={id} onClick={()=>{setActiveStage(id);setSidebarOpen(false);}}
              className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium cursor-pointer transition-all ${activeStage===id?`bg-gradient-to-r ${col.gradient} text-white shadow-sm`:darkMode?'hover:bg-slate-800 text-slate-400':'hover:bg-slate-50 text-slate-600'}`}>
              <span className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${activeStage===id?'bg-white/60':col.dot}`}/>
                {col.title}
              </span>
              <span className={`px-1.5 py-0.5 rounded-full text-xs ${activeStage===id?'bg-white/20 text-white':col.badge}`}>{candidates[id]?.length??0}</span>
            </button>
          );})}
        </div>
      </div>

      {/* Summary */}
      <div className={`mt-auto pt-4 border-t ${darkMode?'border-slate-700':'border-slate-100'}`}>
        <p className={`text-xs font-semibold mb-2 tracking-wider ${darkMode?'text-slate-400':'text-slate-500'}`}>PIPELINE SUMMARY</p>
        {COLUMN_ORDER.map(id=>{const col=COLUMNS[id]; const count=candidates[id]?.length??0; const pct=total>0?Math.round((count/total)*100):0; return (
          <div key={id} className="mb-2">
            <div className="flex justify-between text-xs mb-0.5">
              <span className={darkMode?'text-slate-400':'text-slate-500'}>{col.title}</span>
              <span className={darkMode?'text-slate-300':'text-slate-600'}>{pct}%</span>
            </div>
            <div className={`h-1.5 rounded-full ${darkMode?'bg-slate-700':'bg-slate-100'}`}>
              <div className={`h-1.5 rounded-full bg-gradient-to-r ${col.gradient} transition-all duration-500`} style={{width:`${pct}%`}}/>
            </div>
          </div>
        );})}
      </div>
    </div>
  );

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className={`flex flex-col min-h-0 ${darkMode?'bg-slate-900':'bg-gradient-to-br from-slate-50 via-white to-slate-100'}`}
      style={{ height: 'calc(100vh - var(--sidebar-header-height, 0px))' }}>

      {/* ── Top bar ─────────────────────────────────────────────────────── */}
      <div className={`flex-shrink-0 border-b px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2 ${darkMode?'bg-slate-900 border-slate-700':'bg-white/90 border-slate-200'}`}>
        <div className="min-w-0">
          <h1 className={`text-sm sm:text-xl font-bold leading-tight ${darkMode?'text-white':'text-slate-800'}`}>Hiring Pipeline</h1>
          <p className={`text-xs ${darkMode?'text-slate-400':'text-slate-500'}`}>
            {total>0 ? `${total} candidates · drag to move` : 'Select a JD to begin'}
          </p>
        </div>
        {/* JD selector inline on mobile (no sidebar needed for basic use) */}
        <div className="flex items-center gap-2">
          {!jdsLoading && jds.length>0 && (
            <div className="relative hidden sm:block">
              <HiDocumentText className={`absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none ${darkMode?'text-slate-500':'text-slate-400'}`}/>
              <select value={selectedJDId} onChange={e=>handleJDSearch(e.target.value)}
                className={`pl-7 pr-6 py-1.5 rounded-lg border text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/40 cursor-pointer appearance-none ${darkMode?'bg-slate-800 border-slate-700 text-white':'bg-slate-50 border-slate-200 text-slate-700'}`}>
                <option value="">Select JD...</option>
                {jds.map(jd=><option key={jd.id} value={String(jd.id)}>{extractJDTitle(jd)}</option>)}
              </select>
              <HiChevronDown className={`absolute right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 pointer-events-none ${darkMode?'text-slate-500':'text-slate-400'}`}/>
            </div>
          )}
          {jdSearching && <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin flex-shrink-0"/>}
          {/* Filters button */}
          <button onClick={()=>setSidebarOpen(true)}
            className={`lg:hidden flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${darkMode?'bg-slate-800 text-slate-300 hover:bg-slate-700':'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
            <HiFunnel className="w-3.5 h-3.5"/>
            <span className="hidden xs:inline">Filters</span>
          </button>
        </div>
      </div>

      {/* ── Body ────────────────────────────────────────────────────────── */}
      <div className="flex flex-1 min-h-0 overflow-hidden">

        {/* Desktop sidebar */}
        <div className={`hidden lg:flex flex-shrink-0 w-60 flex-col border-r ${darkMode?'bg-slate-900 border-slate-700':'bg-white border-slate-200'}`}>
          <SidebarContent />
        </div>

        {/* Mobile sidebar drawer */}
        {sidebarOpen && (
          <div className="lg:hidden fixed inset-0 z-40 flex">
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={()=>setSidebarOpen(false)}/>
            <div className={`relative z-50 w-72 max-w-[85vw] flex flex-col shadow-2xl ${darkMode?'bg-slate-900':'bg-white'}`}>
              <div className={`flex items-center justify-between px-4 py-3 border-b flex-shrink-0 ${darkMode?'border-slate-700':'border-slate-200'}`}>
                <span className={`text-sm font-semibold ${darkMode?'text-white':'text-slate-800'}`}>Filters & Stages</span>
                <button onClick={()=>setSidebarOpen(false)} className={`p-1.5 rounded-lg cursor-pointer ${darkMode?'hover:bg-slate-800 text-slate-400':'hover:bg-slate-100 text-slate-500'}`}>
                  <HiXMark className="w-4 h-4"/>
                </button>
              </div>
              <SidebarContent/>
            </div>
          </div>
        )}

        {/* ── Kanban area ───────────────────────────────────────────────── */}
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">

          {/* Mobile JD selector */}
          {!jdsLoading && jds.length>0 && (
            <div className={`sm:hidden flex-shrink-0 px-3 pt-2 pb-1 border-b ${darkMode?'border-slate-700':'border-slate-200'}`}>
              <div className="relative">
                <HiDocumentText className={`absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none ${darkMode?'text-slate-500':'text-slate-400'}`}/>
                <select value={selectedJDId} onChange={e=>handleJDSearch(e.target.value)}
                  className={`w-full pl-8 pr-6 py-2 rounded-lg border text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/40 cursor-pointer appearance-none ${darkMode?'bg-slate-800 border-slate-700 text-white':'bg-white border-slate-200 text-slate-700'}`}>
                  <option value="">Select a Job Description...</option>
                  {jds.map(jd=><option key={jd.id} value={String(jd.id)}>{extractJDTitle(jd)}</option>)}
                </select>
                <HiChevronDown className={`absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none ${darkMode?'text-slate-500':'text-slate-400'}`}/>
              </div>
              {jdSearchError && <p className="text-xs text-red-500 mt-1">{jdSearchError}</p>}
            </div>
          )}

          {/* Stage pills — 3×2 grid on mobile, horizontal scroll on md */}
          <div className={`flex-shrink-0 p-2 border-b lg:hidden ${darkMode?'bg-slate-900 border-slate-700':'bg-white border-slate-200'}`}>
            {/* Mobile: 3-col grid */}
            <div className="grid grid-cols-3 gap-1.5 sm:hidden">
              {[{id:'all',title:'All',dot:'bg-slate-400',gradient:'',count:total}, ...COLUMN_ORDER.map(id=>({...COLUMNS[id],count:candidates[id]?.length??0}))].map(col => (
                <button key={col.id} onClick={()=>setActiveStage(col.id)}
                  className={`flex flex-col items-center gap-0.5 px-1 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                    activeStage===col.id
                      ? col.id==='all' ? darkMode?'bg-slate-700 text-white':'bg-slate-800 text-white' : `bg-gradient-to-r ${col.gradient} text-white shadow-sm`
                      : darkMode?'bg-slate-800 text-slate-400 hover:text-white':'bg-slate-50 text-slate-500 hover:bg-slate-100'
                  }`}>
                  <span className={`w-2 h-2 rounded-full ${activeStage===col.id?'bg-white/70':col.dot}`}/>
                  <span className="leading-tight text-center">{col.title}</span>
                  <span className={`text-xs font-bold ${activeStage===col.id?'opacity-80':'opacity-60'}`}>{col.count}</span>
                </button>
              ))}
            </div>
            {/* sm-lg: horizontal scroll pills */}
            <div className="hidden sm:flex gap-1.5 overflow-x-auto pb-0.5">
              {[{id:'all',title:'All',dot:'bg-slate-400',gradient:'',count:total}, ...COLUMN_ORDER.map(id=>({...COLUMNS[id],count:candidates[id]?.length??0}))].map(col => (
                <button key={col.id} onClick={()=>setActiveStage(col.id)}
                  className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all ${
                    activeStage===col.id
                      ? col.id==='all' ? darkMode?'bg-slate-700 text-white':'bg-slate-800 text-white' : `bg-gradient-to-r ${col.gradient} text-white shadow-sm`
                      : darkMode?'bg-slate-800 text-slate-400 border border-slate-700':'bg-white text-slate-600 border border-slate-200 shadow-sm'
                  }`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${activeStage===col.id?'bg-white/70':col.dot}`}/>
                  {col.title}
                  <span className={`px-1 rounded-full text-xs ${activeStage===col.id?'bg-white/20 text-white':col.id==='all'?'bg-slate-200 text-slate-600':col.badge}`}>{col.count}</span>
                </button>
              ))}
            </div>
          </div>

          {selectedJDId && (
            <PipelineHealthBar
              jobId={selectedJDId}
              signature={COLUMN_ORDER.map((k) => candidates[k]?.length || 0).join('-')}
              darkMode={darkMode}
            />
          )}

          {/* Kanban board */}
          <div className="flex-1 min-h-0 overflow-hidden p-2 sm:p-3">
            <DragDropContext onDragEnd={onDragEnd}>
              {activeStage === 'all' ? (
                <div className="h-full overflow-x-auto overflow-y-hidden">
                  <div className="flex gap-2 h-full" style={{minWidth:`${visibleCols.length * 220}px`}}>
                    {visibleCols.map(col => (
                      <div key={col.id} className="flex-shrink-0 flex flex-col" style={{width:'220px'}}>
                        <PipelineColumn column={col} candidates={filtered[col.id]||[]} darkMode={darkMode}
                          onOpen={openModal} onSendTestLink={handleSendTestLink} onViewExam={handleViewExam}/>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="h-full overflow-y-auto">
                  <PipelineColumn column={visibleCols[0]} candidates={filtered[visibleCols[0].id]||[]} darkMode={darkMode}
                    onOpen={openModal} onSendTestLink={handleSendTestLink} onViewExam={handleViewExam}/>
                </div>
              )}
            </DragDropContext>
          </div>

        </div>
      </div>

      {/* Modals */}
      {modal && modalCol && <CandidateModal key={modal.id} candidate={modal} column={modalCol} onClose={()=>setModal(null)} darkMode={darkMode} jobId={selectedJDId}/>}
      {examModal && <ExamModal result={examModal} onClose={()=>setExamModal(null)} darkMode={darkMode}/>}
    </div>
  );
};

export default HiringPipeline;
