import mongoose from 'mongoose';
import { ApiError } from '../utils/ApiError.js';

export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message,
      }));
      return next(new ApiError(400, errors[0]?.message || 'Validation failed', 'VALIDATION_ERROR', errors));
    }
    req[source] = result.data;
    next();
  };
}

export function validateObjectId(paramName = 'id') {
  return (req, _res, next) => {
    const value = req.params[paramName];
    if (!value || !mongoose.Types.ObjectId.isValid(value)) {
      return next(new ApiError(400, `Invalid identifier format for ${paramName}`, 'INVALID_IDENTIFIER'));
    }
    next();
  };
}
