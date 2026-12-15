/**
 * Talks to the website's own backend API, exactly like the website does: sign in once, then send the JWT
 * as a Bearer token. If the token has expired the server signs in again and repeats the request once.
 */
export class TpmsError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'TpmsError';
    this.status = status;
  }
}

const queryString = (query) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(query || {})) if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
};

export class TpmsClient {
  constructor(config) {
    this.config = config;
    this.token = null;
    this.signingIn = null;
  }

  async #send(path, { method = 'GET', body, query, token } = {}) {
    const url = `${this.config.apiUrl}${path}${queryString(query)}`;
    let res;
    try {
      res = await fetch(url, {
        method,
        headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(this.config.timeoutMs),
      });
    } catch (err) {
      const why = err.name === 'TimeoutError' ? `no answer within ${this.config.timeoutMs / 1000}s` : err.cause?.code || err.message;
      throw new TpmsError(`Cannot reach the website API at ${this.config.apiUrl} (${why}). Is the backend running and TPMS_API_URL correct?`, 0);
    }
    const text = await res.text();
    let data;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (!res.ok) {
      const message = (data && typeof data === 'object' && (data.message || data.error?.message || (typeof data.error === 'string' && data.error))) || `HTTP ${res.status}`;
      throw new TpmsError(String(message), res.status);
    }
    return data;
  }

  async signIn() {
    if (!this.signingIn) {
      this.signingIn = this.#send('/auth/login', { method: 'POST', body: { username: this.config.username, password: this.config.password } })
        .then((data) => {
          if (!data?.token) throw new TpmsError('Login worked but the server returned no token', 500);
          this.token = data.token;
          return { username: data.username, role: data.role };
        })
        .catch((err) => {
          if (err.status === 401) throw new TpmsError('The website rejected TPMS_USERNAME / TPMS_PASSWORD (wrong login for this environment).', 401);
          throw err;
        })
        .finally(() => { this.signingIn = null; });
    }
    return this.signingIn;
  }

  async request(path, options = {}) {
    if (!this.token) await this.signIn();
    try {
      return await this.#send(path, { ...options, token: this.token });
    } catch (err) {
      if (err.status !== 401) throw err;
      this.token = null;                       // expired: sign in again, then repeat once
      await this.signIn();
      return this.#send(path, { ...options, token: this.token });
    }
  }

  get = (path, query) => this.request(path, { query });
  post = (path, body, query) => this.request(path, { method: 'POST', body: body ?? {}, query });
  patch = (path, query) => this.request(path, { method: 'PATCH', query });
}
