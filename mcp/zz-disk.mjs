import { readdirSync, statSync, writeFileSync, statfsSync } from 'node:fs';
import { join } from 'node:path';
const out = [];
const fs = statfsSync('C:\\');
out.push(`C: free ${(fs.bavail * fs.bsize / 1e9).toFixed(2)} GB of ${(fs.blocks * fs.bsize / 1e9).toFixed(1)} GB`);
const since = Date.now() - 6 * 3600_000;
const big = [];
const walk = (dir, depth) => {
  let entries; try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isSymbolicLink()) continue;
    if (e.isDirectory()) { if (depth > 0 && !/^(Windows|\$Recycle\.Bin|System Volume Information|WinSxS)$/i.test(e.name)) walk(p, depth - 1); continue; }
    try { const s = statSync(p); if (s.size > 200e6 || (s.size > 20e6 && s.mtimeMs > since)) big.push([s.size, s.mtime.toISOString(), p]); } catch {}
  }
};
for (const root of ['C:\\Users\\DELL\\Desktop\\talent-pool', 'C:\\Users\\DELL\\AppData\\Local\\Temp', 'C:\\Users\\DELL\\AppData\\Local\\npm-cache', 'C:\\Users\\DELL\\.kiro', 'C:\\Users\\DELL\\AppData\\Local\\ngrok', 'C:\\Users\\DELL\\Downloads', 'C:\\Users\\DELL\\.local']) walk(root, 8);
big.sort((a, b) => b[0] - a[0]);
for (const [s, m, p] of big.slice(0, 40)) out.push(`${(s / 1e6).toFixed(0).padStart(7)} MB  ${m}  ${p}`);
// temp edge profiles I created
let edge = 0; try { edge = readdirSync('C:\\Users\\DELL\\AppData\\Local\\Temp').filter((n) => n.startsWith('tpms-')).length; } catch {}
out.push(`tpms-* temp dirs: ${edge}`);
writeFileSync('C:/Users/DELL/Desktop/talent-pool/mcp/zz-disk.txt', out.join('\n'));
