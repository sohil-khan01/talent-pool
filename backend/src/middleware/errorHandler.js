/**
 * One place that turns any thrown error into a JSON answer.
 *   - errors that carry a `status` (400/401/403/404/409 ...) keep it
 *   - Mongoose validation / bad-id / duplicate-key errors are the client's mistake, so 400 / 400 / 409 instead of 500
 * The body has a top-level `message` (what the UI shows) and the older `error` object.
 */
const describe = (err) => {
  if (err.type === 'entity.too.large') return { status: 413, message: 'Request body is too large.' };
  if (err.status || err.statusCode) return { status: err.status || err.statusCode, message: err.message };
  if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') return { status: 413, message: 'File is too large. Profile photos can be up to 5 MB and resumes up to 70 KB.' };
    return { status: 400, message: err.code === 'LIMIT_FILE_COUNT' ? 'Too many files in one upload.' : err.message };
  }
  if (err.name === 'ValidationError') {
    const text = Object.values(err.errors || {}).map((e) => e.message).join('; ') || err.message;
    return { status: 400, message: text };
  }
  if (err.name === 'CastError') return { status: 400, message: `Invalid ${err.path === '_id' ? 'id' : err.path}` };
  if (err.code === 11000 || /E11000/.test(err.message || '')) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0];
    return { status: 409, message: field ? `A record with this ${field} already exists` : 'This record already exists' };
  }
  return { status: 500, message: err.message || 'Internal Server Error' };
};

export const errorHandler = (err, req, res, next) => { // eslint-disable-line no-unused-vars
  const { status, message } = describe(err);
  if (status >= 500) console.error('❌ Error:', err);
  res.status(status).json({
    message,
    error: { message, status, timestamp: new Date().toISOString() },
  });
};

export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
