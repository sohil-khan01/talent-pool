// Sign-in page for the built-in authorization server. No scripts; every dynamic value is HTML-escaped.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const SCOPE_TEXT = { 'tpms.read': 'Read recruitment data (candidates, resumes, job descriptions, online tests, hiring pipeline, reports). Read-only: nothing can be changed.' };

export function loginPage({ requestId = '', clientName = '', scopes = [], error = '', expired = false } = {}) {
  const body = expired
    ? `<h1>Sign-in link expired</h1><p class="muted">Please start the connection again from ChatGPT.</p>`
    : `<h1>Sign in to TalentPool AI</h1>
      <p class="muted"><strong>${esc(clientName || 'An application')}</strong> is asking to access TalentPool AI with your account.</p>
      <ul>${scopes.map((s) => `<li>${esc(SCOPE_TEXT[s] || s)}</li>`).join('')}</ul>
      <p class="muted">You will see only what your TalentPool role allows.</p>
      ${error ? `<div class="err" role="alert">${esc(error)}</div>` : ''}
      <form method="post" action="/oauth/login" autocomplete="on">
        <input type="hidden" name="request_id" value="${esc(requestId)}">
        <label>Username or email<input name="username" autocomplete="username" required maxlength="200" autofocus></label>
        <label>Password<input name="password" type="password" autocomplete="current-password" required maxlength="200"></label>
        <div class="row">
          <button type="submit" name="action" value="allow">Sign in and allow</button>
          <button type="submit" name="action" value="deny" class="secondary" formnovalidate>Cancel</button>
        </div>
      </form>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>TalentPool AI sign-in</title>
<style>
body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f1f5f9;color:#1e293b;margin:0;display:flex;min-height:100vh;align-items:center;justify-content:center}
main{background:#fff;max-width:420px;width:100%;padding:32px;border-radius:14px;box-shadow:0 10px 30px rgba(15,23,42,.08)}
h1{font-size:22px;margin:0 0 12px}.muted{color:#64748b;font-size:14px;line-height:1.5}ul{font-size:14px;color:#334155;padding-left:18px}
label{display:block;font-size:14px;font-weight:600;margin:14px 0 6px}input{display:block;width:100%;box-sizing:border-box;margin-top:6px;padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;font-size:15px}
.row{display:flex;gap:10px;margin-top:22px}button{flex:1;padding:11px;border:0;border-radius:8px;background:#2563eb;color:#fff;font-size:15px;font-weight:600;cursor:pointer}
button.secondary{background:#e2e8f0;color:#334155}.err{background:#fee2e2;color:#b91c1c;padding:10px 12px;border-radius:8px;font-size:14px;margin-top:12px}
</style></head><body><main>${body}</main></body></html>`;
}
