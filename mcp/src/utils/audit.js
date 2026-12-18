/** One JSON line per event on stdout. Only metadata is logged: never tokens, argument values, or candidate data. */
export const audit = (event) => {
  if (process.env.MCP_AUDIT_SILENT === 'true') return;
  console.log(JSON.stringify({ ts: new Date().toISOString(), type: 'audit', ...event }));
};
export const logError = (message, err) => {
  console.error(JSON.stringify({ ts: new Date().toISOString(), type: 'error', message, error: err?.name, detail: String(err?.message || '').slice(0, 200) }));
};
