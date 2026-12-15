import { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { candidatesAPI, messagingAPI, aiAPI, handleAPIError } from '../utils/api';
import { 
  HiEnvelope, 
  HiBriefcase, 
  HiPencilSquare, 
  HiHandThumbUp, 
  HiSparkles,
  HiMagnifyingGlass,
  HiCheckCircle,
  HiXCircle,
  HiPlus,
  HiTrash,
  HiPencil,
  HiXMark,
} from 'react-icons/hi2';
import { InlineLoader } from './PageLoader';
import { ToastContainer } from './Toast';
import { useToast } from '../utils/toast';
import { EmailDrafter, EmailPreview } from './ai/MessagingAi';

const MessagingCenter = ({ darkMode }) => {
  const { toasts, toast, remove } = useToast();
  const location = useLocation();
  const [selectedCandidates, setSelectedCandidates] = useState(() => (Array.isArray(location.state?.candidateIds) ? location.state.candidateIds : []));
  const [message, setMessage] = useState('');
  const [subject, setSubject] = useState('');
  // The body is written for you from the subject, until you type in the body yourself
  const [bodyAuto, setBodyAuto] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const messageRef = useRef('');
  const bodyAutoRef = useRef(false);
  const draftSeq = useRef(0);
  const [sending, setSending] = useState(false);
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [, setSuccessMessage] = useState('');

  const [messageTemplates, setMessageTemplates] = useState([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  // Template CRUD state
  const [templateModal, setTemplateModal] = useState(null); // null | 'create' | template object
  const [templateForm, setTemplateForm] = useState({ name: '', subject: '', body: '' });
  const [savingTemplate, setSavingTemplate] = useState(false);

  useEffect(() => { messageRef.current = message; bodyAutoRef.current = bodyAuto; }, [message, bodyAuto]);
  useEffect(() => {
    const wanted = subject.trim();
    if (wanted.length < 4) return undefined;
    if (messageRef.current.trim() && !bodyAutoRef.current) return undefined;   // never overwrite text the user wrote or a template
    const seq = ++draftSeq.current;
    const timer = setTimeout(async () => {
      setDrafting(true);
      try {
        const draft = await aiAPI.draftEmail({ instruction: wanted, tone: 'friendly' });
        const stale = seq !== draftSeq.current || (messageRef.current.trim() && !bodyAutoRef.current);
        if (!stale && draft?.body) { setMessage(draft.body); setBodyAuto(true); }
      } catch (err) {
        console.warn('Could not draft the email from the subject:', err?.message);
      } finally {
        if (seq === draftSeq.current) setDrafting(false);
      }
    }, 900);
    return () => clearTimeout(timer);
  }, [subject]);
  const loadTemplates = async () => {
    try {
      setLoadingTemplates(true);
      const templates = await messagingAPI.getTemplates();
      setMessageTemplates(templates || []);
    } catch (err) {
      console.error('Failed to fetch templates:', err);
      setMessageTemplates([]);
    } finally {
      setLoadingTemplates(false);
    }
  };

  useEffect(() => {
    loadTemplates();
  }, []);

  useEffect(() => {
    const fetchCandidates = async () => {
      try {
        setLoading(true);
        setError('');
        const data = await candidatesAPI.getAllUnpaged();
        // Extract skills from nested skills object
        const mapped = data.map((c) => {
          let skillsList = [];
          if (Array.isArray(c.skills)) {
            skillsList = c.skills.filter(Boolean);
          } else if (c.skills) {
            const s = c.skills;
            skillsList = [
              ...(Array.isArray(s.front_end) ? s.front_end : []),
              ...(Array.isArray(s.back_end) ? s.back_end : []),
              ...(Array.isArray(s.databases) ? s.databases : []),
              ...(Array.isArray(s.devops) ? s.devops : []),
              ...(Array.isArray(s.other) ? s.other : []),
            ].filter(Boolean);
          }
          return {
            id: c.id,
            name: c.name || c.username || 'Unknown',
            email: c.email || 'N/A',
            skills: skillsList,
          };
        });
        setCandidates(mapped);
      } catch (err) {
        setError(handleAPIError(err));
      } finally {
        setLoading(false);
      }
    };
    fetchCandidates();
  }, []);

  const filteredCandidates = candidates.filter((c) => {
    const q = searchQuery.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q)
    );
  });

  const toggleCandidate = (id) => {
    setSelectedCandidates((prev) =>
      prev.includes(id) ? prev.filter((cid) => cid !== id) : [...prev, id]
    );
  };

  const selectAll = () => setSelectedCandidates(filteredCandidates.map((c) => c.id));
  const deselectAll = () => setSelectedCandidates([]);

  const isBulk = selectedCandidates.length > 1;

  const openCreateTemplate = () => {
    setTemplateForm({ name: '', subject: '', body: '' });
    setTemplateModal('create');
  };
  const openEditTemplate = (t) => {
    setTemplateForm({ name: t.name, subject: t.subject, body: t.body });
    setTemplateModal(t);
  };
  const saveTemplate = async () => {
    if (!templateForm.name.trim() || !templateForm.subject.trim() || !templateForm.body.trim()) {
      toast.warning('Name, subject and body are required.');
      return;
    }
    setSavingTemplate(true);
    try {
      if (templateModal === 'create') {
        await messagingAPI.createTemplate({ name: templateForm.name, subject: templateForm.subject, body: templateForm.body, iconName: 'HiEnvelope', isActive: true });
        toast.success('Template created successfully.');
      } else {
        await messagingAPI.updateTemplate(templateModal.id, templateForm);
        toast.success('Template updated successfully.');
      }
      setTemplateModal(null);
      await loadTemplates();
    } catch (e) { toast.error('Failed to save template: ' + e.message); }
    setSavingTemplate(false);
  };
  const deleteTemplate = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Delete this template?')) return;
    try {
      await messagingAPI.deleteTemplate(id);
      toast.success('Template deleted.');
      await loadTemplates();
    } catch (e) { toast.error('Failed to delete: ' + e.message); }
  };

  const handleSend = async () => {
    if (selectedCandidates.length === 0) { toast.warning('Please select at least one candidate'); return; }
    if (!message.trim()) { toast.warning('Please enter a message'); return; }
    if (!subject.trim()) { toast.warning('Please enter a subject'); return; }

    setSending(true);
    setError(''); setSuccessMessage('');
    try {
      const response = await messagingAPI.sendBulkEmail({
        candidateIds: selectedCandidates,
        subject: subject.trim(),
        body: message.trim(),
      });
      if (response.success) {
        const count = response.successCount || selectedCandidates.length;
        toast.success(isBulk ? `Bulk email sent to ${count} candidates!` : `Email sent successfully!`);
        setMessage(''); setSubject(''); setSelectedCandidates([]);
      } else {
        toast.error(response.error || 'Failed to send emails');
      }
    } catch (err) {
      toast.error(handleAPIError(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="p-8">
      <ToastContainer toasts={toasts} onRemove={remove} />

      {/* Template CRUD Modal */}
      {templateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setTemplateModal(null)}>
          <div className={`w-full max-w-lg rounded-2xl shadow-2xl p-6 ${darkMode ? 'bg-slate-800' : 'bg-white'}`} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className={`text-lg font-bold ${darkMode ? 'text-white' : 'text-slate-800'}`}>
                {templateModal === 'create' ? 'New Template' : 'Edit Template'}
              </h3>
              <button onClick={() => setTemplateModal(null)} className="cursor-pointer text-slate-400 hover:text-slate-600"><HiXMark className="w-5 h-5" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className={`block text-sm font-medium mb-1 ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>Template Name *</label>
                <input value={templateForm.name} onChange={e => setTemplateForm({ ...templateForm, name: e.target.value })}
                  className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${darkMode ? 'bg-slate-700 border-slate-600 text-white' : 'bg-white border-slate-300'}`}
                  placeholder="e.g. Interview Invitation" />
              </div>
              <div>
                <label className={`block text-sm font-medium mb-1 ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>Email Subject *</label>
                <input value={templateForm.subject} onChange={e => setTemplateForm({ ...templateForm, subject: e.target.value })}
                  className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${darkMode ? 'bg-slate-700 border-slate-600 text-white' : 'bg-white border-slate-300'}`}
                  placeholder="e.g. You are invited for an interview" />
              </div>
              <div>
                <label className={`block text-sm font-medium mb-1 ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>Message Body *</label>
                <textarea value={templateForm.body} onChange={e => setTemplateForm({ ...templateForm, body: e.target.value })} rows={5}
                  className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none ${darkMode ? 'bg-slate-700 border-slate-600 text-white' : 'bg-white border-slate-300'}`}
                  placeholder="Write your email template..." />
              </div>
            </div>
            <div className="flex gap-3 mt-5">
              <button onClick={() => setTemplateModal(null)} className={`flex-1 py-2 rounded-lg text-sm font-medium cursor-pointer ${darkMode ? 'bg-slate-700 text-slate-300' : 'bg-slate-100 text-slate-700'}`}>Cancel</button>
              <button onClick={saveTemplate} disabled={savingTemplate} className="flex-1 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white cursor-pointer hover:bg-blue-700 disabled:opacity-50">
                {savingTemplate ? 'Saving...' : 'Save Template'}
              </button>
            </div>
          </div>
        </div>
      )}

      <h2 className={`text-3xl font-bold mb-2 ${darkMode ? 'text-white' : 'text-slate-800'}`}>
        Messaging Center
      </h2>
      <p className={`mb-8 ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
        Send direct messages or broadcast to multiple candidates
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Candidate Selection */}
        <div className={`lg:col-span-1 rounded-xl border shadow-sm p-6 ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
          <div className="flex items-center justify-between mb-4">
            <h3 className={`text-lg font-semibold ${darkMode ? 'text-white' : 'text-slate-800'}`}>
              Select Recipients ({selectedCandidates.length})
            </h3>
          </div>

          {/* Search */}
          <div className="relative mb-3">
            <input
              type="text"
              placeholder="Search candidates..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`w-full px-4 py-2 pl-8 rounded-lg border text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent ${darkMode
                  ? 'bg-slate-700 border-slate-600 text-white placeholder-slate-400'
                  : 'bg-slate-50 border-slate-300 text-slate-800 placeholder-slate-500'
                }`}
            />
            <HiMagnifyingGlass className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 text-lg" />
          </div>

          <div className="flex gap-2 mb-4">
            <button
              onClick={selectAll}
              className="flex-1 px-3 py-2 bg-blue-100 text-blue-700 rounded-lg text-sm hover:bg-blue-200 transition-colors"
            >
              Select All
            </button>
            <button
              onClick={deselectAll}
              className="flex-1 px-3 py-2 bg-slate-100 text-slate-700 rounded-lg text-sm hover:bg-slate-200 transition-colors"
            >
              Clear
            </button>
          </div>

          {/* Candidate List */}
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {loading ? (
              <InlineLoader message="Loading candidates..." darkMode={darkMode} />
            ) : error ? (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
                {error}
              </div>
            ) : filteredCandidates.length === 0 ? (
              <p className={`text-sm text-center py-6 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                No candidates found
              </p>
            ) : (
              filteredCandidates.map((candidate) => (
                <div
                  key={candidate.id}
                  onClick={() => toggleCandidate(candidate.id)}
                  className={`p-3 border-2 rounded-lg cursor-pointer transition-all ${selectedCandidates.includes(candidate.id)
                      ? 'border-blue-500 bg-blue-50'
                      : darkMode
                        ? 'border-slate-600 hover:border-slate-500 bg-slate-700'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={selectedCandidates.includes(candidate.id)}
                      onChange={() => { }}
                      className="w-4 h-4"
                    />
                    <div className="flex-1 min-w-0">
                      <p className={`font-medium text-sm truncate ${darkMode ? 'text-white' : 'text-slate-800'}`}>
                        {candidate.name}
                      </p>
                      <p className={`text-xs truncate ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                        {candidate.email}
                      </p>
                      {candidate.skills.length > 0 && (
                        <div className="flex gap-1 mt-1 flex-wrap">
                          {candidate.skills.slice(0, 2).map((skill, idx) => (
                            <span key={idx} className="px-2 py-0.5 bg-slate-100 text-slate-600 text-xs rounded">
                              {skill}
                            </span>
                          ))}
                          {candidate.skills.length > 2 && (
                            <span className="px-2 py-0.5 bg-slate-100 text-slate-500 text-xs rounded">
                              +{candidate.skills.length - 2}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Message Composer */}
        <div className={`lg:col-span-2 rounded-xl border shadow-sm p-6 ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
          {/* <div className="flex gap-2 mb-6">
            <button
              onClick={() => setActiveTab('direct')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors flex items-center gap-2 cursor-pointer ${activeTab === 'direct'
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
            >
              <HiChatBubbleLeftRight className="text-lg" />
              Direct Message
            </button>
            <button
              onClick={() => setActiveTab('broadcast')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors flex items-center gap-2 cursor-pointer ${activeTab === 'broadcast'
                  ? 'bg-purple-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
            >
              <HiSpeakerWave className="text-lg" />
              Broadcast
            </button>
          </div> */}

          <div className="mb-4">
            <div className="flex items-center justify-between mb-3">
              <label className={`block text-sm font-medium ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                Message Templates
              </label>
              <button onClick={openCreateTemplate}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white cursor-pointer hover:bg-blue-700">
                <HiPlus className="w-3.5 h-3.5" /> New Template
              </button>
            </div>
            {loadingTemplates ? (
              <InlineLoader message="Loading templates..." darkMode={darkMode} size="sm" />
            ) : messageTemplates.length === 0 ? (
              <div className={`p-4 rounded-lg text-center ${darkMode ? 'bg-slate-700 text-slate-400' : 'bg-slate-100 text-slate-600'}`}>
                No templates yet. Create your first template!
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mb-4">
                {messageTemplates.map((template) => {
                  const IconComponent = template.iconName === 'HiEnvelope' ? HiEnvelope :
                                       template.iconName === 'HiBriefcase' ? HiBriefcase :
                                       template.iconName === 'HiPencilSquare' ? HiPencilSquare :
                                       template.iconName === 'HiHandThumbUp' ? HiHandThumbUp :
                                       template.iconName === 'HiSparkles' ? HiSparkles : HiEnvelope;
                  return (
                    <div key={template.id} className={`relative group p-4 border-2 rounded-lg cursor-pointer transition-all hover:shadow-md ${darkMode ? 'border-slate-600 hover:border-slate-500 bg-slate-700' : 'border-slate-200 hover:border-blue-300 bg-white'}`}
                      onClick={() => { setBodyAuto(false); setMessage(template.body); setSubject(template.subject); }}>
                      {/* Edit/Delete buttons */}
                      <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={e => { e.stopPropagation(); openEditTemplate(template); }}
                          className={`p-1 rounded cursor-pointer ${darkMode ? 'hover:bg-slate-600 text-slate-300' : 'hover:bg-slate-100 text-slate-500'}`}>
                          <HiPencil className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={e => deleteTemplate(template.id, e)}
                          className="p-1 rounded cursor-pointer hover:bg-red-100 text-red-500">
                          <HiTrash className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex items-start gap-3">
                        <IconComponent className="text-3xl flex-shrink-0" />
                        <div className="flex-1 min-w-0 pr-8">
                          <h4 className={`font-semibold text-sm mb-1 ${darkMode ? 'text-white' : 'text-slate-800'}`}>{template.name}</h4>
                          <p className={`text-xs truncate ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>{template.subject}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <EmailDrafter
            darkMode={darkMode}
            onApply={({ subject: s, body }) => { if (body !== undefined) { setBodyAuto(false); setMessage(body); } if (s !== undefined) setSubject(s); }}
          />
          {/* Success/Error handled by toast */}

          <div className="mb-4">
            <label className={`block text-sm font-medium mb-2 ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
              Email Subject *
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Enter email subject..."
              className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${darkMode
                  ? 'bg-slate-700 border-slate-600 text-white placeholder-slate-400'
                  : 'bg-white border-slate-300 text-slate-800'
                }`}
            />
          </div>

          <div className="mb-4">
            <label className={`block text-sm font-medium mb-2 ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
              Message Body *
            </label>
            <textarea
              value={message}
              onChange={(e) => { setBodyAuto(false); setMessage(e.target.value); }}
              placeholder="Type your message here..."
              className={`w-full h-64 px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none ${darkMode
                  ? 'bg-slate-700 border-slate-600 text-white placeholder-slate-400'
                  : 'bg-white border-slate-300 text-slate-800'
                }`}
            />
            <p className={`text-xs mt-1 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {message.length} characters. Use {'{{name}}'} to put each candidate's name.
              {drafting && <span className="ml-2 text-violet-500" data-testid="auto-drafting">Writing the email from your subject...</span>}
              {!drafting && bodyAuto && <span className="ml-2 text-violet-500" data-testid="auto-drafted">Drafted from your subject. Edit it freely.</span>}
            </p>
            <EmailPreview
              subject={subject}
              body={message}
              name={candidates.find((c) => c.id === selectedCandidates[0])?.name}
              darkMode={darkMode}
            />
          </div>

          <div className="flex gap-3">
            <button
              onClick={handleSend}
              disabled={sending || selectedCandidates.length === 0 || !message.trim() || !subject.trim()}
              className={`flex-1 py-3 rounded-lg font-medium transition-colors cursor-pointer ${
                sending || selectedCandidates.length === 0 || !message.trim() || !subject.trim()
                  ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                  : isBulk
                    ? 'bg-purple-600 text-white hover:bg-purple-700'
                    : 'bg-blue-600 text-white hover:bg-blue-700'
              }`}
            >
              {sending ? (
                <div className="flex items-center justify-center gap-2">
                  <InlineLoader message="Sending..." darkMode={darkMode} size="sm" />
                </div>
              ) : selectedCandidates.length === 0 ? (
                'Select candidates to send'
              ) : isBulk ? (
                `Send Bulk Email to ${selectedCandidates.length} Candidates`
              ) : (
                `Send Email to ${selectedCandidates[0] ? candidates.find(c => c.id === selectedCandidates[0])?.name || '1 Candidate' : '1 Candidate'}`
              )}
            </button>
          </div>

          {isBulk && selectedCandidates.length > 0 && (
            <div className={`mt-3 p-3 rounded-lg border text-sm flex items-center gap-2 ${
              darkMode ? 'bg-purple-900/20 border-purple-800 text-purple-300' : 'bg-purple-50 border-purple-200 text-purple-800'
            }`}>
              <HiEnvelope className="w-4 h-4 flex-shrink-0" />
              Bulk mode: email will be personalized and sent to each of the {selectedCandidates.length} selected candidates.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MessagingCenter;
