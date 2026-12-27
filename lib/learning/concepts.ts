// Must match the node labels in the knowledge map (demoNodes in app/page.tsx).
export const MAP_CONCEPTS = [
  "Variables", "Equality", "Inverse operations", "One-step equations",
  "Distributive property", "Multi-step equations", "Coordinate graphing", "Word problems",
];

export function isMathsSubject(subject: string): boolean {
  return /^\s*math/i.test(subject);
}

/** Extra prompt line so the model names concepts the way the knowledge map does. */
export function conceptGuidance(subject: string): string {
  if (!isMathsSubject(subject)) return "";
  return `\nIf the concept you are checking is one of these, set "concept" to that exact name: ${MAP_CONCEPTS.join("; ")}. If none genuinely fits, use your own name.`;
}
