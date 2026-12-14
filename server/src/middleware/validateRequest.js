const ApiError = require('../utils/ApiError');

// validate({ body: zodSchema, query: zodSchema, params: zodSchema })
const validate = (schemas) => (req, res, next) => {
  for (const part of ['params', 'query', 'body']) {
    if (!schemas[part]) continue;
    const result = schemas[part].safeParse(req[part] || {});
    if (!result.success) {
      const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
      return next(ApiError.badRequest(details[0] ? `${details[0].field ? `${details[0].field}: ` : ''}${details[0].message}` : 'Validation failed', details));
    }
    if (part === 'query') {
      req.validatedQuery = result.data;
    } else {
      req[part] = result.data;
    }
  }
  return next();
};
module.exports = validate;
