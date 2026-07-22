// Express 4 does not catch rejected promises from async route handlers —
// an unhandled DB error would otherwise crash the whole process. Wrap every
// async handler with this so errors are forwarded to the error middleware.
export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}
