import { useState, useEffect, lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import './App.css';
import { authAPI } from './utils/api';

// ─── Eagerly loaded (always needed) ──────────────────────────────────────────
import Sidebar from './components/Sidebar';
import Login from './components/Login';
import HomePage from './components/HomePage';
import LogoutListener from './components/LogoutListener';
import GlobalToaster from './components/GlobalToaster';
import FresherRegistration from './components/FresherRegistration';
import CandidateTestPortal from './components/CandidateTestPortal';

// ─── Lazy loaded (only when route is visited) ─────────────────────────────────
const Dashboard        = lazy(() => import('./components/Dashboard'));
const UploadResume     = lazy(() => import('./components/UploadResume'));
const AllCandidates    = lazy(() => import('./components/AllCandidates'));
const JDMatcher        = lazy(() => import('./components/JDMatcher'));
const JDManagement     = lazy(() => import('./components/JDManagement'));
const UploadedJDs      = lazy(() => import('./components/UploadedJDs'));
const MessagingCenter  = lazy(() => import('./components/MessagingCenter'));
const ResumeCustomizer = lazy(() => import('./components/ResumeCustomizer'));
const Settings         = lazy(() => import('./components/Settings'));
const AdminProfile     = lazy(() => import('./components/AdminProfile'));
const CandidateProfile = lazy(() => import('./components/CandidateProfile'));
const Members          = lazy(() => import('./components/Members'));
const CandidateSearch  = lazy(() => import('./components/Candidatesearch'));
const HiringPipeline   = lazy(() => import('./components/HiringPipeline'));
const OnlineTest       = lazy(() => import('./components/OnlineTest'));

// ─── Page loader shown while lazy chunks download ─────────────────────────────
const PageLoader = () => (
  <div className="flex items-center justify-center min-h-screen bg-slate-50">
    <div className="flex flex-col items-center gap-3">
      <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      <p className="text-sm text-slate-500 font-medium">Loading...</p>
    </div>
  </div>
);

// ProtectedRoute — redirects to login if not authenticated, preserving the intended path
const ProtectedRoute = ({ isAuthenticated, children }) => {
  const location = useLocation();
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  return children;
};

function AppRoutes({ isAuthenticated, darkMode, setDarkMode, adminUser, handleLogin, handleLogout }) {
  const [selectedCandidateId, setSelectedCandidateId] = useState(null);
  const location = useLocation();

  // After login, redirect to the page user was trying to visit
  const from = location.state?.from?.pathname || '/dashboard';

  // Check if current route is test portal (should hide sidebar)
  const isTestRoute = location.pathname === '/test';

  if (!isAuthenticated) {
    return (
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/register" element={<FresherRegistration />} />
          <Route path="/login" element={<Login onLogin={handleLogin} darkMode={darkMode} />} />
          <Route path="/test" element={<CandidateTestPortal />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    );
  }

  // If authenticated but on test route, show full-screen test (no sidebar)
  if (isTestRoute) {
    return (
      <div className="h-screen w-screen overflow-hidden">
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/test" element={<CandidateTestPortal />} />
          </Routes>
        </Suspense>
      </div>
    );
  }

  return (
    <div className={`flex h-screen ${darkMode ? 'bg-slate-900' : 'bg-slate-100'}`}>
      <LogoutListener currentUser={adminUser} onLogout={handleLogout} />
      <Sidebar darkMode={darkMode} adminUser={adminUser} onLogout={handleLogout} />
      <div className="flex-1 overflow-y-auto pt-16 lg:pt-0">
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/login" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard darkMode={darkMode} onViewCandidate={(id) => setSelectedCandidateId(id)} />} />
            <Route path="/upload" element={<UploadResume darkMode={darkMode} />} />
            <Route path="/jd-matcher" element={<JDMatcher darkMode={darkMode} onViewCandidate={(id) => setSelectedCandidateId(id)} />} />
            <Route path="/jd-management" element={<JDManagement darkMode={darkMode} />} />
            <Route path="/uploaded-jds" element={<UploadedJDs darkMode={darkMode} />} />
            <Route path="/candidates" element={<AllCandidates darkMode={darkMode} onViewCandidate={(id) => setSelectedCandidateId(id)} />} />
            <Route path="/members" element={<Members darkMode={darkMode} />} />
            <Route path="/messaging" element={<MessagingCenter darkMode={darkMode} />} />
            <Route path="/customizer" element={<ResumeCustomizer darkMode={darkMode} />} />
            <Route path="/profile" element={<AdminProfile darkMode={darkMode} adminUser={adminUser} />} />
            <Route path="/settings" element={<Settings darkMode={darkMode} toggleDarkMode={() => setDarkMode(!darkMode)} />} />
            <Route path="/candidate/:id" element={<CandidateProfile darkMode={darkMode} />} />
            <Route path="/candidate-search" element={<CandidateSearch darkMode={darkMode} />} />
            <Route path="/hiring-pipeline" element={<HiringPipeline darkMode={darkMode} />} />
            <Route path="/online-test" element={<OnlineTest darkMode={darkMode} />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </Suspense>
      </div>
    </div>
  );
}

function App() {
  const [darkMode, setDarkMode] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(null); // null = loading
  const [adminUser, setAdminUser] = useState(null);

  // Restore session on mount
  useEffect(() => {
    const savedAuth = localStorage.getItem('isAuthenticated');
    const savedUser = localStorage.getItem('adminUser');
    const savedDarkMode = localStorage.getItem('darkMode');

    if (savedAuth === 'true' && savedUser) {
      setIsAuthenticated(true);
      setAdminUser(JSON.parse(savedUser));
    } else {
      setIsAuthenticated(false);
    }

    if (savedDarkMode) {
      setDarkMode(JSON.parse(savedDarkMode));
    }
  }, []);

  // Watch localStorage for auth changes (triggered by LogoutListener)
  useEffect(() => {
    const handleStorageChange = () => {
      const savedAuth = localStorage.getItem('isAuthenticated');
      if (isAuthenticated && savedAuth !== 'true') {
        setIsAuthenticated(false);
        setAdminUser(null);
      }
    };

    const interval = setInterval(handleStorageChange, 300);
    window.addEventListener('storage', handleStorageChange);
    return () => {
      clearInterval(interval);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [isAuthenticated]);

  // Sync dark mode
  useEffect(() => {
    localStorage.setItem('darkMode', JSON.stringify(darkMode));
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const handleLogin = (userData) => {
    setIsAuthenticated(true);
    setAdminUser(userData);
    localStorage.setItem('isAuthenticated', 'true');
    localStorage.setItem('adminUser', JSON.stringify(userData));
  };

  const handleLogout = async () => {
    setIsAuthenticated(false);
    setAdminUser(null);
    localStorage.removeItem('isAuthenticated');
    localStorage.removeItem('adminUser');
    localStorage.removeItem('authToken');
    try { await authAPI.logout(); } catch (_) {}
  };

  // Still checking localStorage — render nothing to avoid flash
  if (isAuthenticated === null) return null;

  return (
    <Router>
      <GlobalToaster />
      <AppRoutes
        isAuthenticated={isAuthenticated}
        darkMode={darkMode}
        setDarkMode={setDarkMode}
        adminUser={adminUser}
        handleLogin={handleLogin}
        handleLogout={handleLogout}
      />
    </Router>
  );
}

export default App;
