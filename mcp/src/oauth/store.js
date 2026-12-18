// OAuth state for the built-in authorization server, kept in local files (never in MongoDB, which stays read-only).
//   <stateDir>/signing-key.json : ES256 private key (JWK) used to sign access tokens
//   <stateDir>/state.json       : registered clients and refresh tokens (refresh tokens stored as SHA-256 hashes)
// Authorization codes and pending logins live in memory only (minutes).
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { exportJWK, generateKeyPair, importJWK } from 'jose';

export const sha256 = (s) => createHash('sha256').update(s).digest('hex');
export const randomToken = (bytes = 32) => randomBytes(bytes).toString('base64url');

export class OAuthStateStore {
  constructor(dir) {
    this.dir = dir;
    this.file = join(dir, 'state.json');
    this.keyFile = join(dir, 'signing-key.json');
    mkdirSync(dir, { recursive: true });
    this.state = existsSync(this.file) ? JSON.parse(readFileSync(this.file, 'utf8')) : {};
    this.state.clients ||= {};
    this.state.refresh ||= {};
    this.state.usedRefresh ||= {};
    this.pending = new Map(); // login requests waiting for the user
    this.codes = new Map();   // authorization codes
  }

  save() {
    this.prune();
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.state, null, 2), { mode: 0o600 });
    renameSync(tmp, this.file);
  }

  prune() {
    const now = Math.floor(Date.now() / 1000);
    for (const [h, r] of Object.entries(this.state.refresh)) if (r.exp < now) delete this.state.refresh[h];
    for (const [h, r] of Object.entries(this.state.usedRefresh)) if (r.exp < now) delete this.state.usedRefresh[h];
    for (const [k, v] of this.pending) if (v.exp < Date.now()) this.pending.delete(k);
    for (const [k, v] of this.codes) if (v.exp < Date.now()) this.codes.delete(k);
  }

  /** Loads the signing key, creating it on first use. Returns { privateKey, publicJwk, kid }. */
  async signingKey() {
    if (this.key) return this.key;
    let jwk;
    if (existsSync(this.keyFile)) {
      jwk = JSON.parse(readFileSync(this.keyFile, 'utf8'));
    } else {
      const { privateKey } = await generateKeyPair('ES256', { extractable: true });
      jwk = { ...(await exportJWK(privateKey)), alg: 'ES256', use: 'sig', kid: randomToken(9) };
      writeFileSync(this.keyFile, JSON.stringify(jwk), { mode: 0o600 });
    }
    const { d, ...publicJwk } = jwk; // eslint-disable-line no-unused-vars
    this.key = { privateKey: await importJWK(jwk, 'ES256'), publicKey: await importJWK(publicJwk, 'ES256'), publicJwk, kid: jwk.kid };
    return this.key;
  }

  getClient(id) { return this.state.clients[id]; }
  clientCount() { return Object.keys(this.state.clients).length; }
  putClient(info) { this.state.clients[info.client_id] = info; this.save(); return info; }

  /** Stores a refresh token by hash. `family` ties rotated tokens together for reuse detection. */
  putRefresh(token, record) { this.state.refresh[sha256(token)] = record; this.save(); }
  takeRefresh(token) {
    const h = sha256(token);
    const rec = this.state.refresh[h];
    if (rec) {
      delete this.state.refresh[h];
      this.state.usedRefresh[h] = { family: rec.family, exp: rec.exp };
      this.save();
      return { rec };
    }
    const used = this.state.usedRefresh[h];
    if (used) { // a rotated token came back: assume theft and revoke the whole family
      for (const [k, r] of Object.entries(this.state.refresh)) if (r.family === used.family) delete this.state.refresh[k];
      this.save();
      return { reused: true };
    }
    return {};
  }
  revokeRefresh(token) {
    const h = sha256(token);
    const rec = this.state.refresh[h];
    if (!rec) return;
    for (const [k, r] of Object.entries(this.state.refresh)) if (r.family === rec.family) delete this.state.refresh[k];
    this.save();
  }
}
