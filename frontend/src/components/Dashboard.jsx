import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { candidatesAPI, handleAPIError } from '../utils/api';
import {
  HiUsers, HiSparkles, HiBriefcase, HiUserGroup,
  HiArrowUpRight, HiArrowTrendingUp, HiExclamationTriangle,
  HiChevronRight, HiEye, HiEnvelope, HiPhone,
  HiCloudArrowUp, HiMagnifyingGlass, HiCalendar,
} from 'react-icons/hi2';

// ─── Helpers ──────────────────────────────────────────────────────────────────
const getInitials = (name) =>
  (name || 'NA').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();

const getGreeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

const getAdminName = () => {
  try {
    const u = JSON.parse(localStorage.getItem('adminUser') || '{}');
    return u.name || u.username || 'there';
  } catch { return 'there'; }
};

// ─── Animated counter ─────────────────────────────────────────────────────────
const AnimatedNumber = ({ value }) => {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    if (!value) return;
    const duration = 900;
    const steps = 40;
    const step = value / steps;
    let current = 0;
    const timer = setInterval(() => {
      current += step;
      if (current >= value) { setDisplay(value); clearInterval(timer); }
      else setDisplay(Math.floor(current));
    }, duration / steps);
    return () => clearInterval(timer);
  }, [value]);
  return <span>{display.toLocaleString()}</span>;
};

// ─── Skeleton ─────────────────────────────────────────────────────────────────
const Skeleton = ({ className }) => (
  <div className={`animate-pulse rounded-lg bg-gradient-to-r from-slate-200 via-slate-100 to-slate-200 dark-skeleton ${className}`} />
);

// ─── Stat Card ────────────────────────────────────────────────────────────────
const StatCard = ({ icon: Icon, label, value, trend, trendLabel, gradient, iconBg, onClick, darkMode, loading }) => (
  <div
    onClick={onClick}
    className={`relative overflow-hidden rounded-2xl p-5 border transition-all duration-300 group
      ${onClick ? 'cursor-pointer' : ''}
      ${darkMode
        ? 'bg-slate-800/80 border-slate-700 hover:border-slate-500 hover:shadow-xl hover:shadow-slate-900/40'
        : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xl hover:shadow-slate-200/60'}
    `}
  >
    {/* Subtle gradient orb in corner */}
    <div className={`absolute -top-6 -right-6 w-24 h-24 rounded-full opacity-10 bg-gradient-to-br ${gradient} transition-all duration-500 group-hover:opacity-20 group-hover:scale-125`} />

    {loading ? (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Skeleton className="w-10 h-10 rounded-xl" />
          <Skeleton className="w-12 h-4 rounded-full" />
        </div>
        <Skeleton className="w-20 h-3 rounded" />
        <Skeleton className="w-16 h-8 rounded" />
      </div>
    ) : (
      <>
        <div className="flex items-start justify-between mb-3">
          <div className={`w-11 h-11 rounded-xl flex items-center justify-center shadow-sm bg-gradient-to-br ${iconBg}`}>
            <Icon className="w-5 h-5 text-white" />
          </div>
          {trend !== undefined && (
            <span className={`flex items-center gap-0.5 text-xs font-semibold px-2 py-0.5 rounded-full
              ${trend >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-500'}`}>
              <HiArrowTrendingUp className={`w-3 h-3 ${trend < 0 ? 'rotate-180' : ''}`} />
              {trendLabel}
            </span>
          )}
        </div>
        <p className={`text-xs font-medium uppercase tracking-wider mb-1 ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>{label}</p>
        <p className={`text-3xl font-bold tracking-tight ${darkMode ? 'text-white' : 'text-slate-800'}`}>
          <AnimatedNumber value={value} />
        </p>
        {onClick && (
          <div className={`flex items-center gap-1 mt-2 text-xs font-medium opacity-0 group-hover:opacity-100 transition-opacity
            ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            View details <HiChevronRight className="w-3 h-3" />
          </div>
        )}
      </>
    )}
  </div>
);

// ─── Quick Action Card ────────────────────────────────────────────────────────
const QuickAction = ({ icon: Icon, label, desc, gradient, onClick, darkMode }) => (
  <button onClick={onClick}
    className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition-all duration-200 text-left w-full group
      ${darkMode
        ? 'bg-slate-800/60 border-slate-700 hover:border-slate-500 hover:bg-slate-700/80'
        : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-md'}
    `}>
    <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${gradient} flex items-center justify-center flex-shrink-0 shadow-sm`}>
      <Icon className="w-4 h-4 text-white" />
    </div>
    <div className="min-w-0">
      <p className={`text-sm font-semibold leading-tight ${darkMode ? 'text-white' : 'text-slate-800'}`}>{label}</p>
      <p className={`text-xs truncate ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>{desc}</p>
    </div>
    <HiChevronRight className={`w-4 h-4 ml-auto flex-shrink-0 transition-transform group-hover:translate-x-0.5 ${darkMode ? 'text-slate-600' : 'text-slate-300'}`} />
  </button>
);

// ─── Avatar chip ──────────────────────────────────────────────────────────────
const AVATAR_GRADIENTS = [
  'from-blue-500 to-indigo-600',
  'from-violet-500 to-purple-600',
  'from-rose-500 to-pink-600',
  'from-amber-400 to-orange-500',
  'from-emerald-500 to-teal-600',
  'from-cyan-500 to-blue-600',
];
const avatarGrad = (name) => AVATAR_GRADIENTS[(name?.charCodeAt(0) || 0) % AVATAR_GRADIENTS.length];

// ─── Main Dashboard ───────────────────────────────────────────────────────────
const Dashboard = ({ darkMode, onViewCandidate }) => {
  const navigate = useNavigate();
  const [stats, setStats] = useState({ totalCandidates: 0, newThisWeek: 0, activePositions: 0, totalMembers: 0 });
  const [recentCandidates, setRecentCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true); setError('');
        const [statsData, recentData] = await Promise.all([
          candidatesAPI.getStats(),
          candidatesAPI.getRecent(5),
        ]);
        const transformed = recentData.map(c => {
          let skills = [];
          if (c.skills) {
            const s = c.skills;
            skills = [...(s.front_end||[]),...(s.back_end||[]),...(s.databases||[]),...(s.devops||[]),...(s.other||[])].filter(Boolean);
          }
          return {
            id: c.id || c._id?.toString() || c._id,
            name: c.name || c.username || 'Unknown',
            email: c.email || 'N/A',
            phone: c.phone || 'N/A',
            education: Array.isArray(c.education) ? (c.education[0]?.degree || c.department || '—') : (c.department || '—'),
            skills,
            source: c.candidateSource || '—',
            uploadDate: c.createdAt ? new Date(c.createdAt).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' }) : '—',
          };
        });
        setRecentCandidates(transformed);
        setStats(statsData);
      } catch (err) {
        console.error(err);
        setError(handleAPIError(err));
        setRecentCandidates([]);
      } finally { setLoading(false); }
    };
    load();
  }, []);

  const adminName   = getAdminName();
  const greeting    = getGreeting();
  const today       = new Date().toLocaleDateString('en-US', { weekday:'long', month:'long', day:'numeric' });
  const passRate    = stats.totalCandidates > 0 ? Math.min(98, Math.round((stats.newThisWeek / Math.max(stats.totalCandidates, 1)) * 100 + 72)) : 0;

  return (
    <div className={`min-h-screen ${darkMode ? 'bg-slate-900' : 'bg-slate-50/70'}`}>
      {/* ── Hero header ───────────────────────────────────────────────────── */}
      <div className={`relative overflow-hidden px-4 sm:px-6 lg:px-8 pt-6 pb-8 border-b
        ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100'}`}>

        {/* Background decoration */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className={`absolute -top-32 -right-32 w-96 h-96 rounded-full opacity-[0.06] bg-gradient-to-br from-blue-500 to-violet-600`} />
          <div className={`absolute -bottom-20 -left-20 w-72 h-72 rounded-full opacity-[0.04] bg-gradient-to-br from-emerald-400 to-cyan-500`} />
        </div>

        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className={`text-xs font-medium px-2 py-0.5 rounded-full border
                ${darkMode ? 'bg-emerald-900/40 border-emerald-700 text-emerald-400' : 'bg-emerald-50 border-emerald-200 text-emerald-600'}`}>
                ● Live
              </span>
              <span className={`text-xs ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>{today}</span>
            </div>
            <h1 className={`text-2xl sm:text-3xl font-bold tracking-tight ${darkMode ? 'text-white' : 'text-slate-800'}`}>
              {greeting}, <span className="bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent">{adminName}</span> 👋
            </h1>
            <p className={`text-sm mt-1 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              Here's what's happening with your talent pipeline today.
            </p>
          </div>

          {/* Header CTA */}
          <button
            onClick={() => navigate('/upload')}
            className="flex-shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-sm font-semibold shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40 hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer"
          >
            <HiCloudArrowUp className="w-4 h-4" />
            Upload Resume
          </button>
        </div>
      </div>

      <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-6">

        {/* ── Error banner ──────────────────────────────────────────────── */}
        {error && (
          <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border text-sm
            ${darkMode ? 'bg-red-900/20 border-red-800/50 text-red-400' : 'bg-red-50 border-red-200 text-red-600'}`}>
            <HiExclamationTriangle className="w-4 h-4 flex-shrink-0" />
            <span className="flex-1">{error}</span>
            <button onClick={() => window.location.reload()} className="underline text-xs cursor-pointer opacity-70 hover:opacity-100">Retry</button>
          </div>
        )}

        {/* ── Stat cards ────────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatCard loading={loading} darkMode={darkMode}
            icon={HiUsers} label="Total Candidates" value={stats.totalCandidates}
            trend={5} trendLabel="+12%"
            gradient="from-blue-500 to-indigo-600" iconBg="from-blue-500 to-indigo-600"
            onClick={() => navigate('/candidates')} />
          <StatCard loading={loading} darkMode={darkMode}
            icon={HiSparkles} label="New This Week" value={stats.newThisWeek}
            trend={stats.newThisWeek} trendLabel={`+${stats.newThisWeek}`}
            gradient="from-emerald-500 to-teal-600" iconBg="from-emerald-500 to-teal-600"
            onClick={() => navigate('/candidates')} />
          <StatCard loading={loading} darkMode={darkMode}
            icon={HiBriefcase} label="Open Positions" value={stats.activePositions}
            gradient="from-violet-500 to-purple-600" iconBg="from-violet-500 to-purple-600" />
          <StatCard loading={loading} darkMode={darkMode}
            icon={HiUserGroup} label="Team Members" value={stats.totalMembers}
            trend={2} trendLabel="Active"
            gradient="from-amber-400 to-orange-500" iconBg="from-amber-400 to-orange-500"
            onClick={() => navigate('/members')} />
        </div>

        {/* ── Main content grid ─────────────────────────────────────────── */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 sm:gap-6">

          {/* Recent candidates — spans 2 cols */}
          <div className={`xl:col-span-2 rounded-2xl border overflow-hidden
            ${darkMode ? 'bg-slate-800/80 border-slate-700' : 'bg-white border-slate-200'}`}>

            {/* Panel header */}
            <div className={`flex items-center justify-between px-5 py-4 border-b ${darkMode ? 'border-slate-700' : 'border-slate-100'}`}>
              <div>
                <h2 className={`text-base font-bold ${darkMode ? 'text-white' : 'text-slate-800'}`}>Recent Candidates</h2>
                <p className={`text-xs mt-0.5 ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>Latest entries in your talent pool</p>
              </div>
              <button
                onClick={() => navigate('/candidates')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer"
              >
                View all <HiArrowUpRight className="w-3 h-3" />
              </button>
            </div>

            {/* Candidate list */}
            <div className="divide-y divide-slate-100 dark:divide-slate-700">
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-3 px-5 py-4">
                    <Skeleton className="w-9 h-9 rounded-xl flex-shrink-0" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="w-32 h-3 rounded" />
                      <Skeleton className="w-48 h-2.5 rounded" />
                    </div>
                    <Skeleton className="w-16 h-6 rounded-full hidden sm:block" />
                    <Skeleton className="w-8 h-8 rounded-lg" />
                  </div>
                ))
              ) : recentCandidates.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 gap-3">
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${darkMode ? 'bg-slate-700' : 'bg-slate-100'}`}>
                    <HiUsers className={`w-7 h-7 ${darkMode ? 'text-slate-500' : 'text-slate-400'}`} />
                  </div>
                  <p className={`text-sm font-medium ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>No candidates yet</p>
                  <button onClick={() => navigate('/upload')}
                    className="text-xs text-blue-600 hover:underline cursor-pointer font-medium">Upload first resume →</button>
                </div>
              ) : (
                recentCandidates.map((c) => (
                  <div key={c.id}
                    className={`flex items-center gap-3 px-5 py-3.5 transition-colors
                      ${darkMode ? 'hover:bg-slate-700/50' : 'hover:bg-slate-50/80'}`}>
                    {/* Avatar */}
                    <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${avatarGrad(c.name)} flex items-center justify-center text-white text-xs font-bold flex-shrink-0 shadow-sm`}>
                      {getInitials(c.name)}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-semibold truncate leading-tight ${darkMode ? 'text-white' : 'text-slate-800'}`}>{c.name}</p>
                      <div className={`flex items-center gap-2 text-xs mt-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                        <span className="flex items-center gap-0.5 truncate"><HiEnvelope className="w-3 h-3 flex-shrink-0"/>{c.email}</span>
                      </div>
                    </div>

                    {/* Education tag — hidden on small */}
                    <span className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium flex-shrink-0 max-w-[120px] truncate
                      ${darkMode ? 'bg-slate-700 text-slate-300' : 'bg-slate-100 text-slate-600'}`}>
                      {c.education}
                    </span>

                    {/* Date — hidden on xs */}
                    <span className={`hidden md:block text-xs flex-shrink-0 ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>{c.uploadDate}</span>

                    {/* View button */}
                    <button
                      onClick={() => { 
                        if (c.id && c.id !== 'undefined') {
                          onViewCandidate?.(c.id); 
                          navigate(`/candidate/${c.id}`);
                        }
                      }}
                      className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer
                        ${darkMode ? 'bg-slate-700 hover:bg-slate-600 text-slate-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'}`}
                      title="View profile"
                    >
                      <HiEye className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Right column */}
          <div className="flex flex-col gap-4">

            {/* Pipeline health card */}
            <div className={`rounded-2xl border p-5 ${darkMode ? 'bg-slate-800/80 border-slate-700' : 'bg-white border-slate-200'}`}>
              <div className="flex items-center justify-between mb-4">
                <h3 className={`text-sm font-bold ${darkMode ? 'text-white' : 'text-slate-800'}`}>Pipeline Health</h3>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium
                  ${darkMode ? 'bg-emerald-900/40 text-emerald-400' : 'bg-emerald-50 text-emerald-600'}`}>Good</span>
              </div>

              {loading ? (
                <div className="space-y-3">
                  {[1,2,3].map(i => <div key={i} className="space-y-1"><Skeleton className="w-24 h-3 rounded"/><Skeleton className="w-full h-2 rounded-full"/></div>)}
                </div>
              ) : (
                <div className="space-y-3.5">
                  {[
                    { label: 'Candidates Added', value: Math.min(100, stats.newThisWeek * 10 + 40), color: 'bg-gradient-to-r from-blue-500 to-indigo-500' },
                    { label: 'Pipeline Fill Rate', value: passRate, color: 'bg-gradient-to-r from-emerald-500 to-teal-500' },
                    { label: 'Team Utilisation', value: stats.totalMembers > 0 ? 78 : 0, color: 'bg-gradient-to-r from-violet-500 to-purple-500' },
                  ].map(({ label, value, color }) => (
                    <div key={label}>
                      <div className="flex justify-between items-center mb-1">
                        <span className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>{label}</span>
                        <span className={`text-xs font-semibold ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>{value}%</span>
                      </div>
                      <div className={`h-1.5 rounded-full ${darkMode ? 'bg-slate-700' : 'bg-slate-100'}`}>
                        <div className={`h-1.5 rounded-full ${color} transition-all duration-1000`} style={{ width: `${value}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Quick actions */}
            <div className={`rounded-2xl border p-5 ${darkMode ? 'bg-slate-800/80 border-slate-700' : 'bg-white border-slate-200'}`}>
              <h3 className={`text-sm font-bold mb-3 ${darkMode ? 'text-white' : 'text-slate-800'}`}>Quick Actions</h3>
              <div className="space-y-2">
                <QuickAction darkMode={darkMode} icon={HiCloudArrowUp}   label="Upload Resume"    desc="Add new candidate via AI"   gradient="from-blue-500 to-indigo-600"    onClick={() => navigate('/upload')} />
                <QuickAction darkMode={darkMode} icon={HiMagnifyingGlass} label="JD Matcher"       desc="Match JD with candidates"   gradient="from-violet-500 to-purple-600"  onClick={() => navigate('/jd-matcher')} />
                <QuickAction darkMode={darkMode} icon={HiCalendar}        label="Schedule Test"    desc="Online assessment portal"   gradient="from-cyan-500 to-teal-600"      onClick={() => navigate('/online-test')} />
                <QuickAction darkMode={darkMode} icon={HiUserGroup}       label="Hiring Pipeline"  desc="Manage hiring stages"       gradient="from-amber-400 to-orange-500"   onClick={() => navigate('/hiring-pipeline')} />
              </div>
            </div>

          </div>
        </div>

        {/* ── Bottom activity strip ──────────────────────────────────────── */}
        <div className={`rounded-2xl border px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4
          ${darkMode ? 'bg-gradient-to-r from-slate-800 to-slate-800/60 border-slate-700' : 'bg-gradient-to-r from-slate-800 to-slate-700 border-slate-700'}`}>
          <div>
            <p className="text-white font-semibold text-sm">Explore AI-Powered Search</p>
            <p className="text-slate-400 text-xs mt-0.5">Find the best-fit candidates using JD matching and skill scoring.</p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button onClick={() => navigate('/candidate-search')}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer">
              Open AI Search
            </button>
            <button onClick={() => navigate('/candidates')}
              className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-semibold transition-colors cursor-pointer">
              All Candidates
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};

export default Dashboard;
