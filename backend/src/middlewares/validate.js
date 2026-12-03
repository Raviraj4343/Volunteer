/**
 * middlewares/validate.js — runs a Zod schema against req.body / req.query /
 * req.params BEFORE the controller. Controllers can then trust their input.
 *
 * Connects to: validators/*.js (the schemas), utils/ApiError.js.
 * Used in routes like:
 *   router.post("/", validate({ body: createMissionSchema }), createMission)
 */
import { ApiError } from "../utils/ApiError.js";

export function validate(schemas) {
  // `schemas` looks like { body?, query?, params? } — each a Zod schema.
  return (req, res, next) => {
    const errors = [];
    const validated = { ...req.validated };

    for (const key of ["params", "query", "body"]) {
      if (!schemas[key]) continue;

      const result = schemas[key].safeParse(req[key]);
      if (result.success) {
        // Parsed data has defaults applied and strings coerced to numbers.
        validated[key] = result.data;
      } else {
        for (const issue of result.error.issues) {
          errors.push({ field: [key, ...issue.path].join("."), message: issue.message });
        }
      }
    }

    if (errors.length) throw ApiError.unprocessable("Some fields are invalid.", errors);

    // Express 5 makes req.query read-only, so parsed values live on req.validated.
    req.validated = validated;
    next();
  };
}
