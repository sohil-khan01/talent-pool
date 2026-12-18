import { existsSync, readFileSync, readdirSync, statfsSync, writeFileSync } from 'node:fs';
const M = 'C:/Users/DELL/Desktop/talent-pool/mcp';
const out = [];
const fs = statfsSync('C:\\');
out.push(`C: free ${(fs.bavail * fs.bsize / 1e9).toFixed(2)} GB`);
out.push(`mcp files: ${readdirSync(M).join(', ')}`);
for (const d of ['.oauth', '.oauth-synthetic']) {
  const f = `${M}/${d}/state.json`;
  if (!existsSync(`${M}/${d}`)) { out.push(`${d}: missing`); continue; }
  if (!existsSync(f)) { out.push(`${d}: no state.json (${readdirSync(`${M}/${d}`).join(',')})`); continue; }
  try {
    const s = JSON.parse(readFileSync(f, 'utf8'));
    out.push(`${d}: ${Object.keys(s.clients || {}).length} clients: ${Object.values(s.clients || {}).map((c) => `${c.client_id} "${c.client_name}" ${c.redirect_uris?.[0]}`).join(' | ')}`);
  } catch (e) { out.push(`${d}: state.json unreadable (${e.message})`); }
}
const log = existsSync(`${M}/mcp-server.log`) ? readFileSync(`${M}/mcp-server.log`, 'utf8').split('\n').filter((l) => /oauth|invalid|client/i.test(l)).slice(-8) : [];
out.push('real-server log oauth lines:', ...log);
const tmp = 'C:/Users/DELL/AppData/Local/Temp';
try { out.push(`tpms-* temp dirs: ${readdirSync(tmp).filter((n) => n.startsWith('tpms-')).length}`); } catch {}
writeFileSync(`${M}/zz-state.txt`, out.join('\n'));
