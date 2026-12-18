import { z } from 'zod';
import { defineTool } from './define.js';
import { Member, JobDescription, EmailTemplate } from '../models.js';
import { aggregate, countDocs, findMany, findOne, pageInfo } from '../utils/db.js';
import { objectId, text } from '../utils/schemas.js';
import { notFound } from '../utils/errors.js';
import { cleanText, maskEmail } from '../utils/sanitize.js';
import { containsRe } from '../services/candidates.js';
import { memberCounts } from '../services/dashboard.js';
import { ROLES } from '../config/env.js';

const P = 'members:read';
// password, phone and account settings are never selected.
const PROJECTION = { username: 1, email: 1, role: 1, department: 1, status: 1, lastLogin: 1, createdAt: 1 };
const NOTE = 'Credentials, phone numbers and account settings are never returned; email is masked. The app stores no per-member recruiter assignments, so activity is limited to what members created.';
const toMember = (m) => ({ memberId: String(m._id), username: cleanText(m.username, 80), email: maskEmail(m.email), role: m.role, department: cleanText(m.department, 80) || null, status: m.status, lastLoginAt: m.lastLogin || null, joinedAt: m.createdAt });

const listMembers = (filter, a) => async () => {
  const f = filter(a);
  const [total, rows] = await Promise.all([countDocs(Member, f), findMany(Member, f, { projection: PROJECTION, sort: { username: 1, _id: 1 }, skip: (a.page - 1) * a.limit, limit: a.limit })]);
  return { total, rows };
};

export const memberTools = [
  defineTool({
    name: 'get_team_members', title: 'Team members', permission: P, paginated: true,
    description: 'Team members with role, department and status. Deleted members are excluded.',
    input: { search: text(80).optional(), role: z.enum(ROLES).optional(), department: text(80).optional(), status: z.enum(['ACTIVE', 'INACTIVE']).optional() },
    handler: async (a) => {
      const { total, rows } = await listMembers((x) => ({ status: x.status || { $ne: 'DELETED' }, ...(x.role ? { role: x.role } : {}), ...(x.department ? { department: containsRe(x.department) } : {}), ...(x.search ? { $or: [{ username: containsRe(x.search) }, { department: containsRe(x.search) }] } : {}) }), a)();
      return { message: `${total} member(s)`, data: { members: rows.map(toMember) }, pagination: pageInfo(a.page, a.limit, total), notes: [NOTE] };
    },
  }),
  defineTool({
    name: 'get_member_details', title: 'Member details', permission: P, input: { memberId: objectId },
    description: 'One team member with the job descriptions and email templates they created.',
    handler: async ({ memberId }) => {
      const m = await findOne(Member, { _id: memberId, status: { $ne: 'DELETED' } }, PROJECTION);
      if (!m) throw notFound('Member');
      const [jds, templates] = await Promise.all([countDocs(JobDescription, { createdBy: memberId }), countDocs(EmailTemplate, { createdBy: memberId })]);
      return { message: 'Member retrieved successfully', data: { ...toMember(m), activity: { jobDescriptionsCreated: jds, emailTemplatesCreated: templates } }, notes: [NOTE] };
    },
  }),
  defineTool({
    name: 'get_active_members', title: 'Active members', permission: P, paginated: true,
    description: 'Active team members.',
    handler: async (a) => {
      const { total, rows } = await listMembers(() => ({ status: 'ACTIVE' }), a)();
      return { message: `${total} active member(s)`, data: { members: rows.map(toMember) }, pagination: pageInfo(a.page, a.limit, total), notes: [NOTE] };
    },
  }),
  defineTool({
    name: 'get_member_roles', title: 'Member roles', permission: P,
    description: 'Roles in use and the number of active members in each.',
    handler: async () => { const m = await memberCounts(); return { message: 'Roles retrieved', data: { availableRoles: ROLES, activeByRole: m.activeByRole } }; },
  }),
  defineTool({
    name: 'get_team_activity_summary', title: 'Team activity summary', permission: P,
    description: 'Recent sign-ins and the number of job descriptions created per member.',
    handler: async () => {
      const [recent, perMember, counts] = await Promise.all([
        findMany(Member, { status: 'ACTIVE', lastLogin: { $ne: null } }, { projection: PROJECTION, sort: { lastLogin: -1 }, limit: 10 }),
        aggregate(JobDescription, [{ $match: { createdBy: { $ne: null } } }, { $group: { _id: '$createdBy', jobDescriptions: { $sum: 1 } } }, { $sort: { jobDescriptions: -1 } }, { $limit: 10 }]),
        memberCounts(),
      ]);
      const names = new Map((await findMany(Member, { _id: { $in: perMember.map((p) => p._id) } }, { projection: { username: 1 }, limit: 10 })).map((m) => [String(m._id), m.username]));
      return { message: 'Team activity retrieved', data: { members: counts, recentSignIns: recent.map((m) => ({ username: cleanText(m.username, 80), role: m.role, lastLoginAt: m.lastLogin })), jobDescriptionsCreated: perMember.map((p) => ({ username: cleanText(names.get(String(p._id)), 80) || 'unknown', count: p.jobDescriptions })) }, notes: [NOTE] };
    },
  }),
];
