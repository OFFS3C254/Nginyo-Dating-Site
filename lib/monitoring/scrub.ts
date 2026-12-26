const RULES: [RegExp, string][] = [
  [/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[email]"],
  [/\beyJ[\w-]+(\.[\w-]+)*/g, "[token]"],
  [/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "[id]"],
  [/([?&][\w-]+)=[^&\s"')]+/g, "$1=[value]"],
  [/\b\d{4}-\d{2}-\d{2}\b/g, "[date]"],
  [/\+?\d[\d ()-]{7,}\d/g, "[number]"],
  [/\b[\w-]{32,}\b/g, "[token]"],
];

/** Takes personal details and secrets out of an error message before it leaves the server. */
export const scrub = (text: string): string =>
  RULES.reduce((s, [pattern, label]) => s.replace(pattern, label), text).slice(0, 1000);
