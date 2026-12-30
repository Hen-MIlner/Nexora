/** The tutor model sometimes writes LaTeX, which the app would show as raw code. Turn it into plain text. */
export function plainMaths(text: string): string {
  return text
    .replace(/[\u00a0\u2009\u202f]/g, " ")
    .replace(/\\[()[\]]|\$\$/g, "")
    .replace(/\\(?:d|t)?frac\{([^{}]*)\}\{([^{}]*)\}/g, "$1/$2")
    .replace(/\\times/g, "×")
    .replace(/\\div/g, "÷")
    .replace(/\\cdot/g, "·")
    // Brackets left behind once their backslashes are lost, such as "(x)" or "(5x = 20)".
    .replace(/(^|[^A-Za-z0-9])\(([a-z]|\d+[a-z]|[^()]*=[^()]*)\)/g, "$1$2");
}

/** Parses a tutor response, cleaning every string in it. */
export function parseTutorJson(body: string) {
  return JSON.parse(body, (_key, value) => (typeof value === "string" ? plainMaths(value) : value));
}
