import { AppError } from '../utils/AppError.js';

export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const issues = result.error.issues.map((issue) => {
        const field = issue.path.length ? `${issue.path.join('.')}: ` : '';
        return `${field}${issue.message}`;
      });
      return next(new AppError(issues.join('; '), 400, issues));
    }

    if (source === 'body') {
      req.body = result.data;
    } else if (source === 'query') {
      req.validatedQuery = result.data;
    } else if (source === 'params') {
      req.validatedParams = result.data;
    }
    return next();
  };
}
