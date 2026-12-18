/** Errors whose message is safe to show to the model/user. Everything else becomes a generic internal error. */
export class ToolError extends Error {
  constructor(code, message) { super(message); this.name = 'ToolError'; this.code = code; }
}
export const notFound = (what) => new ToolError('NOT_FOUND', `${what} not found`);
export const forbidden = (msg = 'You do not have permission to use this tool') => new ToolError('FORBIDDEN', msg);
export const unsupported = (msg) => new ToolError('NOT_SUPPORTED', msg);
export const badInput = (msg) => new ToolError('INVALID_INPUT', msg);
