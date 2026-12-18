import './setup.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { createApp } from '../src/app.js';
import { allTools } from '../src/tools/index.js';
import { makePrincipal } from '../src/middleware/permissions.js';

test('database connection failure: startup rejects, health is 503, tools return a sanitized error', async () => {
  await assert.rejects(connectDatabase('mongodb://127.0.0.1:1/unreachable'), (err) => !/password|@/.test(err.message));
  await disconnectDatabase().catch(() => {});

  const http = createApp().listen(0, '127.0.0.1');
  await new Promise((r) => http.once('listening', r));
  try {
    const h = await fetch(`http://127.0.0.1:${http.address().port}/health`);
    assert.equal(h.status, 503);
    assert.equal((await h.json()).database, 'disconnected');
  } finally { await new Promise((r) => http.close(r)); }

  const tool = allTools.find((t) => t.name === 'get_total_candidates');
  const r = await tool.run({}, { authInfo: { extra: { principal: makePrincipal({ id: 't', role: 'MANAGER' }) } } });
  assert.equal(r.isError, true);
  assert.equal(r.structuredContent.error.code, 'INTERNAL_ERROR');
  assert.equal(r.structuredContent.message, 'The request could not be completed due to an internal error.');
});
