/** Map a template's category from the database to a thumbnail layout. */
export function thumbKind(category = "") {
  const c = category.toLowerCase();
  if (c.includes("classic") || c.includes("executive")) return "classic";
  if (c.includes("creative") || c.includes("minimal")) return "minimal";
  if (c.includes("compact") || c.includes("two")) return "compact";
  return "modern";
}
