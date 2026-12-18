import { defineTool } from './define.js';
import { EmailTemplate, InterviewSchedule } from '../models.js';
import { aggregate, countDocs, findMany } from '../utils/db.js';
import { objectId } from '../utils/schemas.js';
import { cleanText, maskEmail } from '../utils/sanitize.js';
import { loadCandidate } from '../services/candidates.js';
import { listSchedules } from '../services/tests.js';

const P = 'messaging:read';
const NOTE = 'The app does not store a message log (no sent-message, delivery or reply records). Only email templates and the "test invitation sent" flag on test schedules exist, so only those are reported. Message bodies are never returned.';

export const messagingTools = [
  defineTool({
    name: 'get_messaging_summary', title: 'Messaging summary', permission: P,
    description: 'Email template count and test-invitation status counts. Read-only.',
    handler: async () => {
      const [templates, sent, notSent] = await Promise.all([findMany(EmailTemplate, {}, { projection: { name: 1, updatedAt: 1 }, sort: { name: 1 }, limit: 100 }), countDocs(InterviewSchedule, { testLinkSent: true }), countDocs(InterviewSchedule, { testLinkSent: false })]);
      return { message: 'Messaging summary retrieved', data: { emailTemplates: { count: templates.length, names: templates.map((t) => cleanText(t.name, 80)) }, testInvitations: { sent, notSent } }, notes: [NOTE] };
    },
  }),
  defineTool({
    name: 'get_candidate_communication_status', title: 'Candidate communication status', permission: P, input: { candidateId: objectId },
    description: 'Whether a candidate has an email on file and whether test invitations were sent for their tests.',
    handler: async ({ candidateId }) => {
      const c = await loadCandidate(candidateId);
      const { items } = await listSchedules({ candidateId }, { page: 1, limit: 20 });
      return { message: 'Communication status retrieved', data: { candidateId: String(c._id), hasEmail: Boolean(c.email), emailMasked: maskEmail(c.email), hasPhone: Boolean(c.phone), testInvitations: items.map((t) => ({ testId: t.testId, testDate: t.testDate, status: t.status, invitationSent: t.invitationSent })) }, notes: [NOTE] };
    },
  }),
  defineTool({
    name: 'get_pending_communications', title: 'Pending communications', permission: P, paginated: true,
    description: 'Scheduled tests whose invitation has not been sent yet.',
    handler: async (a) => {
      const { items, pagination } = await listSchedules({ status: 'SCHEDULED' }, a, { testDate: 1, testTime: 1, _id: 1 });
      const pending = items.filter((t) => !t.invitationSent);
      return { message: `${pending.length} pending invitation(s) on this page`, data: { pendingInvitations: pending }, pagination, notes: [NOTE, 'Pagination counts scheduled tests; filtering to not-yet-invited is applied per page.'] };
    },
  }),
  defineTool({
    name: 'get_message_delivery_statistics', title: 'Message delivery statistics', permission: P,
    description: 'Invitation counts by test status. Delivery results (bounces, opens, replies) are not recorded by the app.',
    handler: async () => {
      const rows = await aggregate(InterviewSchedule, [{ $group: { _id: { status: '$status', sent: '$testLinkSent' }, count: { $sum: 1 } } }]);
      return { message: 'Delivery statistics retrieved', data: { invitationsByStatus: rows.map((r) => ({ testStatus: r._id.status, invitationSent: Boolean(r._id.sent), count: r.count })), deliveryTracking: 'not available' }, notes: [NOTE] };
    },
  }),
  defineTool({
    name: 'get_candidate_message_history', title: 'Candidate message history', permission: 'messaging:history', input: { candidateId: objectId },
    description: 'Communication events for one candidate (metadata only, content redacted). Requires the messaging:history permission.',
    handler: async ({ candidateId }) => {
      await loadCandidate(candidateId);
      const { items } = await listSchedules({ candidateId }, { page: 1, limit: 50 });
      return { message: items.length ? 'Communication events retrieved' : 'No communication events recorded', data: { events: items.map((t) => ({ type: 'test_invitation', testId: t.testId, relatedTestDate: t.testDate, sent: t.invitationSent, content: '[redacted]' })) }, notes: [NOTE] };
    },
  }),
];
