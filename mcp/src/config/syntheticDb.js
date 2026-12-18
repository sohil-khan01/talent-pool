// Tests and the seeder never use MONGODB_URI as is: they switch it to a throw-away synthetic database
// on the same cluster, so real candidate data can never be read or changed by them.
export const SYNTHETIC_DB = 'tpms_mcp_synthetic';

export function syntheticUri(uri = process.env.MCP_SYNTHETIC_MONGODB_URI || process.env.MONGODB_URI) {
  if (!uri) throw new Error('MONGODB_URI is not set in mcp/.env');
  if (process.env.MCP_SYNTHETIC_MONGODB_URI) return process.env.MCP_SYNTHETIC_MONGODB_URI;
  const m = /^(mongodb(?:\+srv)?:\/\/[^/?]+)(\/[^?]*)?(\?.*)?$/.exec(uri.trim());
  if (!m) throw new Error('MONGODB_URI is not a valid mongodb:// or mongodb+srv:// URI');
  return `${m[1]}/${SYNTHETIC_DB}${m[3] || ''}`;
}
