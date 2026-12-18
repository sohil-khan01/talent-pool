import { forbidden } from '../utils/errors.js';

// Permission model for the MCP layer. The website itself has roles but no fine-grained matrix
// (every authenticated admin route is open to all staff), so this layer is deliberately stricter.
export const PERMISSIONS = [
  'dashboard:read', 'candidates:read', 'resumes:read', 'jd:read', 'tests:read', 'pipeline:read',
  'talent:read', 'members:read', 'messaging:read', 'messaging:history', 'reports:read', 'pii:read',
];

const STANDARD = ['dashboard:read', 'candidates:read', 'resumes:read', 'jd:read', 'tests:read', 'pipeline:read', 'talent:read', 'messaging:read'];

export const ROLE_PERMISSIONS = {
  ADMIN: PERMISSIONS,
  MANAGER: PERMISSIONS,
  TEAM_LEAD: [...STANDARD, 'members:read', 'reports:read'],
  SENIOR_RECRUITER: [...STANDARD, 'members:read', 'reports:read'],
  RECRUITER: STANDARD,
  HR_EXECUTIVE: [...STANDARD, 'members:read'],
};

export const permissionsFor = (role) => new Set(ROLE_PERMISSIONS[role] || []); // unknown role => nothing

export const hasPermission = (principal, permission) => Boolean(principal && principal.permissions?.has(permission));

export function requirePermission(principal, permission) {
  if (!principal) throw Object.assign(forbidden('Authentication required'), { code: 'UNAUTHENTICATED' });
  if (!hasPermission(principal, permission)) throw forbidden(`Your role (${principal.role}) lacks the "${permission}" permission`);
}

export const makePrincipal = ({ id, role, source }) => ({ id, role, source, permissions: permissionsFor(role) });
