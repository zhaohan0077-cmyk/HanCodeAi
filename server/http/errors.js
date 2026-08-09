export function apiError(code, message, status = 400) {
  const error = new Error(message);
  error.code = code;
  error.status = status;
  return error;
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const status = Number.isInteger(error?.status) ? error.status : 500;
  const code = error?.code || (status === 500 ? 'INTERNAL_ERROR' : 'REQUEST_FAILED');
  const message = status === 500 ? 'Internal server error' : String(error.message || 'Request failed');
  res.status(status).json({ error: { code, message } });
}
