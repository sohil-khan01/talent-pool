import { z } from 'zod';
import { defineTool } from './define.js';
import { dateRangeShape, skillList, text, rangeCheck, CANDIDATE_STATUS } from '../utils/schemas.js';
import { badInput } from '../utils/errors.js';
import { searchCandidates } from '../services/candidates.js';
import { availableSkills, experienceDistribution, skillDistribution, talentStatistics } from '../services/talent.js';

const P = 'talent:read';
const NOTE = 'Searches only the internal TalentPool database (documented skills). No external websites or social networks are used. The website\'s Talent Radar uses AI ranking; this tool is a deterministic filter, so ordering may differ.';

export const talentRadarTools = [
  defineTool({
    name: 'search_talent_pool', title: 'Search talent pool', permission: P, paginated: true,
    description: 'Find candidates by free text, required skills (all/any) and minimum experience, e.g. "MERN", "DevOps and AWS", "Elasticsearch".',
    input: { q: text(100).optional(), skills: skillList.optional().describe('ALL required'), anySkills: skillList.optional().describe('At least one'), minExperience: z.number().min(0).max(60).optional(), location: text(100).optional(), status: z.enum(CANDIDATE_STATUS).optional() },
    handler: async (a) => {
      if (![a.q, a.skills, a.anySkills, a.minExperience, a.location, a.status].some((v) => v !== undefined)) throw badInput('Provide at least one search criterion');
      const { items, pagination } = await searchCandidates(a, { page: a.page, limit: a.limit, sort: a.minExperience !== undefined ? 'experience' : 'newest' });
      return { message: `${pagination.total} candidate(s) found`, data: { candidates: items }, pagination, notes: [NOTE] };
    },
  }),
  defineTool({
    name: 'get_available_skills', title: 'Available skills', permission: P, paginated: true,
    description: 'Distinct skills in the talent pool with the number of candidates having each (most common first). Optional text filter.',
    input: { contains: text(60).optional() },
    handler: async (a) => {
      const { items, pagination } = await availableSkills(a, a);
      return { message: `${pagination.total} distinct skill(s)`, data: { skills: items }, pagination, notes: ['Skills are grouped case-insensitively; spelling variants such as "React" and "React.js" count separately.'] };
    },
  }),
  defineTool({
    name: 'get_skill_distribution', title: 'Skill distribution', permission: P,
    description: 'Top skills with candidate counts and share of the pool, ready for a bar or pie chart.',
    input: { top: z.number().int().min(1).max(50).default(15), ...dateRangeShape },
    handler: async (a) => {
      if (!rangeCheck(a.fromDate, a.toDate)) throw badInput('fromDate must not be after toDate');
      const d = await skillDistribution(a);
      return { message: `Top ${d.skills.length} skill(s)`, data: { ...d, chart: { type: 'bar', labels: d.skills.map((s) => s.skill), series: [{ name: 'Candidates', values: d.skills.map((s) => s.candidates) }] } } };
    },
  }),
  defineTool({
    name: 'get_candidates_by_technology', title: 'Candidates by technology', permission: P, paginated: true,
    description: 'Candidates who list a technology as a skill or used it in a project (e.g. Java, Elasticsearch, AWS).',
    input: { technology: text(60), minExperience: z.number().min(0).max(60).optional() },
    handler: async (a) => {
      const { items, pagination } = await searchCandidates({ technology: a.technology, minExperience: a.minExperience }, { page: a.page, limit: a.limit, sort: 'experience' });
      return { message: `${pagination.total} candidate(s) with ${a.technology}`, data: { technology: a.technology, candidates: items }, pagination, notes: [NOTE] };
    },
  }),
  defineTool({
    name: 'get_experience_distribution', title: 'Experience distribution', permission: P,
    description: 'Number of candidates per years-of-experience band.',
    handler: async () => {
      const d = await experienceDistribution();
      return { message: 'Experience distribution retrieved', data: { ...d, chart: { type: 'pie', labels: d.buckets.map((b) => b.range), series: [{ name: 'Candidates', values: d.buckets.map((b) => b.candidates) }] } }, notes: ['Years are parsed from the free-text experience on resumes; "Not stated" means none could be read.'] };
    },
  }),
  defineTool({
    name: 'get_talent_pool_statistics', title: 'Talent pool statistics', permission: P,
    description: 'Pool size, active/passive split, sources, top locations and resume coverage.',
    handler: async () => ({ message: 'Talent pool statistics retrieved', data: await talentStatistics() }),
  }),
];
