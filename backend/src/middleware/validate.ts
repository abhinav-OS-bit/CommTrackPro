import { Request, Response, NextFunction } from "express";
import { ZodObject, ZodError } from "zod";

const REQUEST_SCHEMA_KEYS = ["body", "query", "params"];

// ─── Schema shape guard ──────────────────────────────────────────────────────
// validateRequest parses { body, query, params }; a schema with other top-level
// keys silently validates nothing (BUG-011). Throws so that can't recur.
export function assertRequestSchemaShape(schema: ZodObject<any, any>): void {
  const keys = Object.keys(schema.shape);
  const extra = keys.filter((k) => !REQUEST_SCHEMA_KEYS.includes(k));
  if (keys.length === 0 || extra.length > 0) {
    throw new Error(
      `validateRequest schema must wrap fields in body/query/params; got keys: ${keys.join(", ") || "(none)"}`,
    );
  }
}

export function validateRequest(schema: ZodObject<any, any>) {
  assertRequestSchemaShape(schema);
  const middleware = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      // Allow modifying request object properties (body, query, params) after parsing
      // e.g. stripping out unknown keys or doing type coercions
      const parsed = await schema.parseAsync({
        body: req.body,
        query: req.query,
        params: req.params,
      });

      req.body = parsed.body ?? req.body;
      req.query = (parsed.query ?? req.query) as any;
      req.params = (parsed.params ?? req.params) as any;

      next();
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({
          error: "Validation failed",
          issues: error.issues.map((err: any) => ({
            path: err.path.join("."),
            message: err.message,
          })),
        });
        return;
      }
      next(error);
    }
  };
  return Object.assign(middleware, { requestSchema: schema });
}
