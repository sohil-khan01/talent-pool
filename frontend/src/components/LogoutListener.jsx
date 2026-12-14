import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

const LogoutListener = ({ currentUser, onLogout }) => {
  const navigate = useNavigate();
  const hasLoggedOutRef = useRef(false);

  useEffect(() => {
    if (!currentUser?.username) return;

    const username = currentUser.username;

    const performLogout = () => {
      if (hasLoggedOutRef.current) return;
      hasLoggedOutRef.current = true;

      // Show notification overlay
      showNotification();

      // Clear auth data
      localStorage.removeItem('authToken');
      localStorage.removeItem('adminUser');
      localStorage.removeItem('isAuthenticated');

      // Notify App
      if (onLogout) onLogout();

      // Navigate to login after short delay
      setTimeout(() => {
        removeNotification();
        navigate('/', { replace: true });
      }, 2000);
    };

    const showNotification = () => {
      removeNotification();
      const el = document.createElement('div');
      el.id = 'force-logout-overlay';
      el.innerHTML = `
        <div style="
          position:fixed;top:0;left:0;right:0;bottom:0;
          background:rgba(0,0,0,0.85);z-index:99999;
          display:flex;align-items:center;justify-content:center;
          font-family:system-ui,sans-serif;
        ">
          <div style="
            background:linear-gradient(135deg,#1e293b,#334155);
            color:white;padding:40px;border-radius:16px;
            text-align:center;max-width:380px;width:90%;
            border:1px solid #475569;box-shadow:0 25px 50px rgba(0,0,0,0.4);
          ">
            <div style="font-size:52px;margin-bottom:16px;">⚠️</div>
            <div style="font-size:22px;font-weight:700;margin-bottom:12px;">Account Deactivated</div>
            <div style="font-size:15px;color:#cbd5e1;line-height:1.6;">
              Your account has been deactivated by an administrator.<br/>
              Redirecting to login...
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(el);
    };

    const removeNotification = () => {
      const el = document.getElementById('force-logout-overlay');
      if (el) el.remove();
    };

    // Poll localStorage for force-logout flag (set by admin deactivation)
    const pollInterval = setInterval(() => {
      if (hasLoggedOutRef.current) {
        clearInterval(pollInterval);
        return;
      }
      const flag = localStorage.getItem(`forceLogout_${username}`);
      if (flag) {
        localStorage.removeItem(`forceLogout_${username}`);
        performLogout();
      }
    }, 1000);

    return () => {
      clearInterval(pollInterval);
      removeNotification();
    };
  }, [currentUser?.username]); // eslint-disable-line

  return null;
};

export default LogoutListener;
