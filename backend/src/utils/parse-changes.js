/**
 * Checks an edit and returns only the fields that were sent. Without this, a
 * schema's default values would empty every field that was left out.
 */
export function parseChanges(schema, payload) {
  const parsed = schema.partial().parse(payload || {});
  return Object.fromEntries(Object.entries(parsed).filter(([key]) => payload && key in payload));
}
