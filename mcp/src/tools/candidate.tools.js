import { z } from 'zod';
import { defineTool } from './define.js';
import { CANDIDATE_STATUS, dateRangeShape, objectId, skillList, text, rangeCheck } from '../utils/schemas.js';
import { badInput, forbidden } from '../utils/errors.js';
import { hasPermission } from '../middleware/permissions.js';
import { UntrustedText, cleanText } from '../utils/sanitize.js';
import { lastNDaysCondition } from '../utils/time.js';
import { contactFor, countCandidates, loadCandidate, parsingStatus, resumeParts, searchCandidates } from '../services/candidates.js';

const P = 'candidates:read';
const sortBy = z.enum(['newest', 'oldest', 'name', 'experience']).default('newest').describe('Sort order');
const experienceShape = {
  minExperience: z.number().min(0).max(60).optional().describe('Minimum total years of experience (parsed from the resume text)'),
  maxExperience: z.number().min(0).max(60).optional().describe('Maximum total years of experience'),
};
const NOTE_EXP = 'Experience years are parsed from the free-text "total experience" on each resume (first number found); they are total years, not per-skill years.';

const checkRanges = (a) => {
  if (!rangeCheck(a.fromDate, a.toDate)) throw badInput('fromDate must not be after toDate');
  if (!rangeCheck(a.minExperience, a.maxExperience)) throw badInput('minExperience must not exceed maxExperience');
};

/** Builds a paginated candidate list tool from an argument -> filters mapping. */
const listTool = ({ name, title, description, input, filters, message, notes = [], requireOne }) => defineTool({
  name, title, description, permission: P, paginated: true, input,
  handler: async (a) => {
    checkRanges(a);
    if (requireOne && !requireOne.some((k) => a[k] !== undefined)) throw badInput(`Provide at least one of: ${requireOne.join(', ')}`);
    const { items, pagination } = await searchCandidates(filters(a), { page: a.page, limit: a.limit, sort: a.sortBy });
    return { message: items.length ? message(pagination.total) : 'No candidates matched the filters', data: { candidates: items }, pagination, notes: [...notes, ...(items.length ? [] : [])] };
  },
});

export const candidateTools = [
  listTool({
    name: 'get_candidates', title: 'List candidates',
    description: 'List candidates with optional status and registration-date filters. Contact details are masked and excluded.',
    input: { status: z.enum(CANDIDATE_STATUS).optional().describe('ACTIVE or PASSIVE sourcing thread'), ...dateRangeShape, sortBy },
    filters: (a) => ({ status: a.status, fromDate: a.fromDate, toDate: a.toDate }),
    message: (t) => `Found ${t} candidate(s)`,
  }),

  defineTool({
    name: 'get_candidate_details', title: 'Candidate professional profile', permission: P,
    description: 'Professional profile of one candidate: designation, skills, experience, education, projects, certifications. Email and phone are masked unless includeContact is true and your role allows it.',
    input: { candidateId: objectId, includeContact: z.boolean().default(false).describe('Request unmasked contact details (needs the pii:read permission)') },
    handler: async (a, { principal }) => {
      if (a.includeContact && !hasPermission(principal, 'pii:read')) throw forbidden('Your role cannot view unmasked contact details');
      const c = await loadCandidate(a.candidateId);
      const t = new UntrustedText();
      const parts = resumeParts(c, t);
      return {
        message: 'Candidate retrieved successfully',
        data: {
          candidateId: String(c._id), name: cleanText(c.name, 120), currentDesignation: cleanText(c.title, 120) || null,
          location: cleanText(c.location, 120) || null, totalExperience: cleanText(c.totalExperience, 40) || null,
          status: c.threadType, source: c.source, registeredAt: c.createdAt, lastUpdatedAt: c.updatedAt,
          contact: contactFor(c, a.includeContact), ...parts, resumeOnFile: Boolean(c.resumePath), parsingStatus: parsingStatus(c),
        },
        meta: t.meta(),
      };
    },
  }),

  listTool({
    name: 'search_candidates', title: 'Search candidates',
    description: 'Search candidates by free text (name, designation, location, skills, summary) combined with validated filters.',
    input: {
      q: text(100).optional().describe('Free text'), name: text(100).optional(), candidateId: objectId.optional(),
      skills: skillList.optional().describe('ALL of these skills must be listed'), anySkills: skillList.optional().describe('At least one of these skills'),
      education: text(100).optional(), designation: text(100).optional(), location: text(100).optional(),
      status: z.enum(CANDIDATE_STATUS).optional(), ...experienceShape, ...dateRangeShape, sortBy,
    },
    filters: (a) => a,
    message: (t) => `Found ${t} candidate(s)`, notes: [NOTE_EXP],
  }),

  listTool({
    name: 'get_candidates_by_skill', title: 'Candidates by skill',
    description: 'Candidates whose documented skills include the given skills (e.g. React.js and Node.js). "React" also matches "React.js".',
    input: { skills: skillList, matchMode: z.enum(['all', 'any']).default('all'), ...experienceShape, sortBy },
    filters: (a) => ({ [a.matchMode === 'any' ? 'anySkills' : 'skills']: a.skills, minExperience: a.minExperience, maxExperience: a.maxExperience }),
    message: (t) => `Found ${t} candidate(s) with the requested skills`, notes: [NOTE_EXP],
  }),

  listTool({
    name: 'get_candidates_by_experience', title: 'Candidates by years of experience',
    description: 'Candidates within a total-years-of-experience range, optionally limited to a skill (e.g. Java, more than 2 years).',
    input: { ...experienceShape, skill: text(60).optional(), sortBy: sortBy.default('experience') },
    filters: (a) => ({ minExperience: a.minExperience, maxExperience: a.maxExperience, skills: a.skill ? [a.skill] : undefined }),
    requireOne: ['minExperience', 'maxExperience'],
    message: (t) => `Found ${t} candidate(s) in the experience range`,
    notes: [NOTE_EXP, 'A skill filter checks the listed skills; years are the candidate\'s total experience, not experience with that skill.'],
  }),

  listTool({
    name: 'get_candidates_by_education', title: 'Candidates by education',
    description: 'Candidates whose degree, institution or branch matches the text.',
    input: { education: text(100), sortBy },
    filters: (a) => ({ education: a.education }),
    message: (t) => `Found ${t} candidate(s) with matching education`,
  }),

  listTool({
    name: 'get_candidates_by_job_role', title: 'Candidates by job role',
    description: 'Candidates whose current designation or a past job title matches the role text.',
    input: { jobRole: text(100), sortBy },
    filters: (a) => ({ jobRole: a.jobRole }),
    message: (t) => `Found ${t} candidate(s) with a matching role`,
  }),

  defineTool({
    name: 'get_recent_candidates', title: 'Recently added candidates', permission: P, paginated: true,
    description: 'Candidates registered during the last N days (default 7), newest first.',
    input: { days: z.number().int().min(1).max(365).default(7) },
    handler: async (a) => {
      const { items, pagination } = await searchCandidates({ createdSince: lastNDaysCondition(a.days) }, { page: a.page, limit: a.limit, sort: 'newest' });
      return { message: `${pagination.total} candidate(s) added in the last ${a.days} day(s)`, data: { days: a.days, candidates: items }, pagination };
    },
  }),

  listTool({
    name: 'get_candidates_by_status', title: 'Candidates by status',
    description: 'Candidates by sourcing status (ACTIVE or PASSIVE). The candidate record has no other status; for hiring stage use get_candidates_by_stage.',
    input: { status: z.enum(CANDIDATE_STATUS), sortBy },
    filters: (a) => ({ status: a.status }),
    message: (t) => `Found ${t} candidate(s)`,
  }),

  defineTool({
    name: 'get_candidate_count', title: 'Count candidates', permission: P,
    description: 'Number of candidates matching optional filters.',
    input: { status: z.enum(CANDIDATE_STATUS).optional(), skill: text(60).optional(), ...experienceShape, ...dateRangeShape },
    handler: async (a) => {
      checkRanges(a);
      const count = await countCandidates({ status: a.status, skills: a.skill ? [a.skill] : undefined, minExperience: a.minExperience, maxExperience: a.maxExperience, fromDate: a.fromDate, toDate: a.toDate });
      return { message: `${count} candidate(s) match`, data: { count } };
    },
  }),
];
