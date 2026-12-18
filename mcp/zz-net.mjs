import { writeFileSync } from 'node:fs';
const out = [];
const t = async (label, fn) => { try { out.push(`${label}: ${await fn()}`); } catch (e) { out.push(`${label}: ERROR ${e.cause?.code || e.message}`); } };
await t('local 127.0.0.1:8787/health', async () => (await fetch('http://127.0.0.1:8787/health', { signal: AbortSignal.timeout(5000) })).status);
await t('ngrok tunnels', async () => (await (await fetch('http://127.0.0.1:4040/api/tunnels', { signal: AbortSignal.timeout(5000) })).json()).tunnels.map((x) => `${x.public_url} -> ${x.config.addr}`).join('; '));
for (let i = 1; i <= 3; i++) {
  await t(`public /health try ${i}`, async () => { const r = await fetch('https://outer-graceful-overhead.ngrok-free.dev/health', { headers: { 'user-agent': 'tpms-check' }, signal: AbortSignal.timeout(15000) }); return `${r.status} ${(await r.text()).slice(0, 60)}`; });
}
writeFileSync('C:/Users/DELL/Desktop/talent-pool/mcp/zz-net.txt', out.join('\n'));
