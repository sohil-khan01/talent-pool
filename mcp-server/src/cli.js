#!/usr/bin/env node
/**
 * Command line for the same data the MCP tools use.
 *
 *   node src/cli.js search "java developer with 2 years"      AI search in plain language
 *   node src/cli.js candidates [text]                          list or find candidates
 *   node src/cli.js candidate <id>                             one full profile
 *   node src/cli.js jobs                                       saved job descriptions
 *   node src/cli.js match <jobId>                              best candidates for a job
 *   node src/cli.js stats                                      dashboard numbers
 *   node src/cli.js today                                      aaj kitne candidate aaye aur unka result kya raha
 *   node src/cli.js report yesterday|week|month|2026-12-10     the same report for another period
 *   node src/cli.js ask "aaj kitne candidate aaye or result kya raha"   ask in your own words (Hinglish or English)
 *   node src/cli.js tools                                      every tool with what it needs
 *   node src/cli.js call <tool> key=value key=value            run any tool by name, e.g. call get_pipeline jobId=6b20...
 *   node src/cli.js call <tool> '{"json":"arguments"}'         same, with JSON (in PowerShell prefer key=value)
 *
 * Add  --json  for raw JSON instead of a table.   Environment: TPMS_ENV=local|production (see README).
 * It follows the same read-only rule as the MCP server (production is read-only by default).
 */
import { z } from 'zod';
import { loadConfig, ConfigError } from './config.js';
import { TpmsClient, TpmsError } from './client.js';
import { buildTools } from './tools.js';
import { renderReport } from './report.js';
import { periodFromText, rangeFor, customRange, parseDateOnly } from './period.js';

const argv = process.argv.slice(2);
const asJson = argv.includes('--json');
const args = argv.filter((a) => a !== '--json');
const [command, ...rest] = args;

// "key=value" arguments: the schema decides whether a value is text, a number, true/false or a comma list
const fieldKind = (schema) => {
  let cur = schema;
  for (let i = 0; i < 6 && cur; i += 1) {
    const t = cur.def?.type;
    if (['array', 'number', 'boolean'].includes(t)) return t;
    cur = cur.def?.innerType;
  }
  return 'string';
};
const parsePairs = (pairs, shape = {}) => Object.fromEntries(pairs.map((p) => {
  const at = p.indexOf('=');
  if (at < 1) throw new Error(`"${p}" is not key=value`);
  const key = p.slice(0, at); const raw = p.slice(at + 1);
  const kind = shape[key] ? fieldKind(shape[key]) : 'string';
  const value = kind === 'array' ? raw.split(',').map((x) => x.trim()).filter(Boolean)
    : kind === 'number' ? Number(raw)
    : kind === 'boolean' ? /^(1|true|yes)$/i.test(raw)
    : raw;
  return [key, value];
}));

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const out = (s) => process.stdout.write(`${s}\n`);
const fail = (s, code = 1) => { process.stderr.write(`${s}\n`); process.exit(code); };

const table = (rows, columns) => {
  if (!rows.length) return '(nothing found)';
  const cells = rows.map((r) => columns.map(([, get]) => String(get(r) ?? '').replace(/\s+/g, ' ').slice(0, 60)));
  const width = columns.map(([title], i) => Math.max(title.length, ...cells.map((c) => c[i].length)));
  const line = (parts) => parts.map((p, i) => p.padEnd(width[i])).join('  ').trimEnd();
  return [line(columns.map(([t]) => t)), line(width.map((w) => '-'.repeat(w))), ...cells.map(line)].join('\n');
};

const HELP = `TPMS command line

  search "<what you need>"      AI search, e.g. search "react developer 3 years Jaipur"
  candidates [text]             list or find candidates by name, email or skill
  candidate <id>                full profile of one candidate
  jobs                          saved job descriptions
  match <jobId>                 best candidates for a saved job
  today                         aaj kitne candidate aaye aur unka result kya raha
  report <period>               same for: yesterday, week, month, last-week, last-month, 7days, or a date (2026-12-10)
  ask "<question>"              ask in your own words, e.g. ask "pichle 3 din me kitne candidate aaye aur kitne pass hue"
  stats                         dashboard numbers
  tools                         all tools and their arguments
  call <tool> key=value ...     run any tool, e.g. call get_pipeline jobId=6b20da06...
                                lists use commas: candidateIds=id1,id2   (JSON also works: '{"jobId":"..."}')

  --json                        print raw JSON
  TPMS_ENV=production           use the production site (read-only unless .env.production allows writing)`;

const main = async () => {
  if (!command || ['help', '--help', '-h'].includes(command)) return out(HELP);
  const config = loadConfig();
  const client = new TpmsClient(config);
  const tools = new Map(buildTools().map((t) => [t.name, t]));

  const run = async (name, input = {}) => {
    const tool = tools.get(name);
    if (!tool) throw new Error(`Unknown tool "${name}". Run: node src/cli.js tools`);
    if (tool.write && config.readOnly) throw new Error(`"${name}" changes data and the ${config.envName} environment is read-only (TPMS_READ_ONLY).`);
    const parsed = tool.schema ? z.object(tool.schema).safeParse(input) : { success: true, data: {} };
    if (!parsed.success) throw new Error(`Bad arguments for ${name}: ${parsed.error.issues.map((i) => `${i.path.join('.') || 'input'} ${i.message}`).join('; ')}`);
    return tool.run(parsed.data, client);
  };
  const show = (data, render) => out(asJson ? JSON.stringify(data, null, 2) : render(data));
  const reportFor = async (range, sections) => {
    const data = await run('get_activity_report', { from: iso(range.from), to: iso(new Date(+range.to - 1)) });
    return show(data, (r) => renderReport({ ...r, period: { ...r.period, label: range.label } }, table, sections));
  };

  switch (command) {
    case 'search': {
      const query = rest.join(' ');
      if (query.length < 3) return fail('Usage: search "java developer with 2 years"');
      const d = await run('search_candidates_ai', { query, limit: 20 });
      return show(d, (x) => `Understood as: ${x.understoodAs.skills.join(', ') || '-'}${x.understoodAs.minYears ? ` | ${x.understoodAs.minYears}+ years` : ''}${x.understoodAs.location ? ` | ${x.understoodAs.location}` : ''}  (${x.answeredBy})\n\n${table(x.candidates, [['SCORE', (c) => c.score], ['NAME', (c) => c.name], ['TITLE', (c) => c.title], ['YEARS', (c) => c.years], ['WHY', (c) => c.reason], ['ID', (c) => c.candidateId]])}`);
    }
    case 'candidates': {
      const d = await run('list_candidates', { search: rest.join(' ') || undefined, size: 50 });
      return show(d, (x) => `${x.total} candidate(s)\n\n${table(x.candidates, [['NAME', (c) => c.name], ['EMAIL', (c) => c.email], ['TITLE', (c) => c.title], ['EXP', (c) => c.experience], ['SKILLS', (c) => c.skills.slice(0, 5).join(', ')], ['ID', (c) => c.id]])}`);
    }
    case 'candidate': {
      if (!rest[0]) return fail('Usage: candidate <id>');
      return out(JSON.stringify(await run('get_candidate', { candidateId: rest[0] }), null, 2));
    }
    case 'jobs': {
      const d = await run('list_job_descriptions');
      return show(d, (x) => table(x, [['TITLE', (j) => j.title], ['EXPERIENCE', (j) => j.experience], ['SKILLS', (j) => (j.skills || []).join(', ')], ['ID', (j) => j.jobId]]));
    }
    case 'match': {
      if (!rest[0]) return fail('Usage: match <jobId>   (get ids with: jobs)');
      const d = await run('match_candidates_to_job', { jobId: rest[0], limit: 20 });
      return show(d, (x) => table(x, [['SCORE', (c) => c.score], ['NAME', (c) => c.name], ['EXPERIENCE', (c) => c.experienceMatch], ['MATCHED', (c) => (c.matchedSkills || []).join(', ')], ['MISSING', (c) => (c.missingSkills || []).join(', ')], ['ID', (c) => c.candidateId]]));
    }
    case 'today':
      return reportFor(rangeFor('today'), {});
    case 'report': {
      const word = rest.join(' ').trim().toLowerCase();
      const alias = { week: 'this_week', month: 'this_month', '7days': 'last_7_days', 'last-week': 'last_week', 'last-month': 'last_month', 'this-week': 'this_week', 'this-month': 'this_month', 'last-7-days': 'last_7_days' };
      const named = alias[word] || word;
      let range;
      if (!word) range = rangeFor('today');
      else if (['today', 'yesterday', 'this_week', 'last_week', 'this_month', 'last_month', 'last_7_days'].includes(named)) range = rangeFor(named);
      else {
        const dates = word.split(/\s+/).map(parseDateOnly);
        if (dates.length && dates.every(Boolean) && dates.length <= 2) range = customRange(dates[0], dates[1] || dates[0]);
        else range = periodFromText(word);
      }
      if (!range) return fail('Period samajh nahi aaya. Try: report yesterday | week | month | last-week | 7days | 2026-12-10 | 2026-12-01 2026-12-10');
      return reportFor(range, {});
    }
    case 'ask': {
      const question = rest.join(' ').trim();
      if (question.length < 3) return fail('Usage: ask "aaj kitne candidate aaye aur unka result kya raha"');
      const range = periodFromText(question);
      const lower = question.toLowerCase();
      // "total kitne candidates hain" has no period: it is a count of everyone, not a report
      if (!range && /\b(total|kul|sab|saare|all)\b/.test(lower) && /\b(candidates?|log)\b/.test(lower)) return out(JSON.stringify(await run('get_dashboard_stats'), null, 2));
      const reportish = !!range || /\b(kitne|kitna|kaun kaun|how many|report|summary|aaye|aaya|aayi|naye|naya|new)\b/.test(lower);
      if (reportish) {
        const wantsResults = /result|natija|nateeja|pass|fail|score|marks|test|exam|paper/.test(lower);
        const wantsCandidates = /candidate|candidates|aaye|aaya|aayi|naye|naya|new|apply|applied|resume|upload/.test(lower);
        const sections = { candidates: !(wantsResults && !wantsCandidates), results: !(wantsCandidates && !wantsResults) };
        const used = range || rangeFor('today');
        if (!asJson) out(`Samjha: ${used.label} ka report (${[sections.candidates && 'naye candidates', sections.results && 'test results'].filter(Boolean).join(' + ')})\n`);
        return reportFor(used, sections);
      }
      // anything else is treated as "find me this kind of candidate"
      if (!asJson) out('Samjha: candidate search\n');
      const d = await run('search_candidates_ai', { query: question, limit: 20 });
      return show(d, (x) => table(x.candidates, [['SCORE', (c) => c.score], ['NAME', (c) => c.name], ['TITLE', (c) => c.title], ['YEARS', (c) => c.years], ['WHY', (c) => c.reason], ['ID', (c) => c.candidateId]]));
    }
    case 'stats':
      return out(JSON.stringify(await run('get_dashboard_stats'), null, 2));
    case 'tools':
      return out(table([...tools.values()], [['TOOL', (t) => t.name], ['KIND', (t) => (t.write ? 'changes data' : 'read')], ['WHAT IT DOES', (t) => t.title]]));
    case 'call': {
      const [name, ...given] = rest;
      if (!name) return fail('Usage: call <tool> key=value ...   (see: tools)');
      let input = {};
      if (given.length === 1 && given[0].trim().startsWith('{')) {
        try { input = JSON.parse(given[0]); } catch { return fail('Those arguments are not valid JSON. Use key=value instead, e.g. call get_candidate candidateId=6b06...'); }
      } else {
        input = parsePairs(given, tools.get(name)?.schema);
      }
      return out(JSON.stringify(await run(name, input), null, 2));
    }
    default:
      return fail(`Unknown command "${command}".\n\n${HELP}`);
  }
};

main().catch((err) => {
  if (err instanceof ConfigError) fail(`Configuration problem: ${err.message}`);
  fail(err instanceof TpmsError ? err.message : `Failed: ${err.message}`);
});
