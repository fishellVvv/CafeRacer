const names = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
const normalize = value => value.normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLowerCase();
const dayIndex = value => names.findIndex(name => [normalize(name), `${normalize(name)}s`].includes(normalize(value)));

export function parseOpeningHours(value) {
  if (!value) return [];
  return value.split("\n").map((original, id) => {
    const match = original.trim().match(/^(.+?)(?::\s*|,\s*de\s+)([0-2]\d:[0-5]\d)\s*(?:–|-|a)\s*([0-2]\d:[0-5]\d)\.?$/iu);
    if (!match || [match[2], match[3]].some(time => Number(time.slice(0, 2)) > 23)) return { id, original, raw: true };
    let text = match[1].toLowerCase();
    const eve = /v[ií]speras de festivo/iu.test(text);
    text = text.replace(/v[ií]speras de festivo/giu, "").replace(/\s+y\s+/giu, ",");
    const days = new Set();
    for (const part of text.split(",").map(item => item.trim()).filter(Boolean)) {
      const range = part.split(/\s+a\s+/u);
      const first = dayIndex(range[0]), last = range.length === 2 ? dayIndex(range[1]) : first;
      if (range.length > 2 || first < 0 || last < 0) return { id, original, raw: true };
      for (let day = first;; day = (day + 1) % 7) { days.add(day); if (day === last) break; }
    }
    if (!days.size && !eve) return { id, original, raw: true };
    return { id, original, days: [...days], eve, start: match[2], end: match[3] };
  });
}

export function formatOpeningHours(blocks) {
  return blocks.map(block => {
    if (block.original !== undefined) return block.original;
    const parts = names.filter((_, index) => block.days.includes(index));
    if (block.eve) parts.push("vísperas de festivo");
    const description = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} y ${parts.at(-1)}` : parts[0];
    return `${description[0].toUpperCase()}${description.slice(1)}: ${block.start}–${block.end}.`;
  }).join("\n");
}

export const validOpeningHours = blocks => blocks.every(block => block.raw || ((block.days.length > 0 || block.eve) && block.start && block.end));
