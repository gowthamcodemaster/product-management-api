function createResponse(success, data, error = null) {
  const response = { success, data };
  if (error) {
    response.error = error;
  }
  return response;
}

export function errorHandler(err, req, res, next) {
  console.error('Error:', err);

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json(createResponse(false, null, {
      message: 'Invalid JSON payload',
      code: 'INVALID_JSON'
    }));
  }

  if (err.name === 'ValidationError') {
    return res.status(400).json(createResponse(false, null, {
      message: err.message,
      code: 'VALIDATION_ERROR',
      details: err.details
    }));
  }

  const statusCode = err.statusCode || 500;
  const message = statusCode === 500 ? 'Internal server error' : err.message;
  const code = statusCode === 500 ? 'INTERNAL_ERROR' : (err.code || 'ERROR');

  res.status(statusCode).json(createResponse(false, null, {
    message,
    code
  }));
}

export function notFoundHandler(req, res) {
  res.status(404).json(createResponse(false, null, {
    message: 'Route not found',
    code: 'NOT_FOUND'
  }));
}