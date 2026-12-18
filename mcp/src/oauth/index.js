import { env } from '../config/env.js';
import { TalentPoolOAuthProvider } from './provider.js';

/** The built-in authorization server instance, or null when MCP_OAUTH_MODE is not "builtin". */
export const oauthProvider = env.oauthMode === 'builtin' ? new TalentPoolOAuthProvider() : null;
