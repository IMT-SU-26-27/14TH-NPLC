// Turns plain-text CP constraints (e.g. "1 <= n <= 10^5" or "`-10^9 ≤ a, b ≤ 10^9`") into KaTeX-ready LaTeX
// for display only. The raw human-readable text stays unchanged in the database and admin form.
// Existing LaTeX ($...$, $$...$$) and fenced code blocks (```...```) are left untouched.

const PRESERVED_SPAN = /(\$\$[\s\S]*?\$\$|\$[^$\n]+\$|`[^`\n]+`)/g;

const ATOM = String.raw`(?:\|[A-Za-z](?:_[A-Za-z0-9]+)?\||-?\d+(?:\^\d+)?|[A-Za-z](?:_[A-Za-z0-9]+)?(?:\^\d+)?)`;
const EXPR = String.raw`${ATOM}(?:\s*(?:[+\-*/×]\s*${ATOM}|,\s*[A-Za-z](?:_[A-Za-z0-9]+)?))*`;
const OP = String.raw`(?:<=|>=|!=|≤|≥|≠|⩽|⩾|<|>|=)`;
const COMPARISON_SOURCE = String.raw`${EXPR}(?:\s*${OP}\s*${EXPR})+`;
const COMPARISON = new RegExp(String.raw`(?<![A-Za-z0-9_])(${COMPARISON_SOURCE})(?![A-Za-z0-9_])`, "g");
const EXACT_COMPARISON = new RegExp(String.raw`^\s*(${COMPARISON_SOURCE})\s*$`);
const STANDALONE_POWER = /(?<![A-Za-z0-9_^])(-?\d+)\^(\d+)(?![A-Za-z0-9_])/g;

function toLatex(expr: string): string {
  return expr
    .replace(/<=|≤/g, "\\le")
    .replace(/>=|≥/g, "\\ge")
    .replace(/!=|≠/g, "\\ne")
    .replace(/⩽/g, "\\leqslant")
    .replace(/⩾/g, "\\geqslant")
    .replace(/\s*[*×]\s*/g, " \\times ")
    .replace(/\^(\d+)/g, "^{$1}")
    .replace(/_([A-Za-z0-9]{2,})/g, "_{$1}");
}

function formatPlainSegment(segment: string): string {
  const withComparisons = segment.replace(COMPARISON, (match) => `$${toLatex(match)}$`);
  return withComparisons
    .split(/(\$[^$\n]+\$)/g)
    .map((part, i) => (i % 2 === 1 ? part : part.replace(STANDALONE_POWER, (_, base: string, exp: string) => `$${base}^{${exp}}$`)))
    .join("");
}

function formatPreservedSpan(span: string): string {
  if (!span.startsWith("`")) return span;
  const inner = span.slice(1, -1);
  const match = EXACT_COMPARISON.exec(inner);
  return match ? `$${toLatex(match[1])}$` : span;
}

function formatLine(line: string): string {
  const listMatch = /^(\s*(?:[-*+]|\d+\.)\s+)(.*)$/.exec(line);
  const prefix = listMatch ? listMatch[1] : "";
  const body = listMatch ? listMatch[2] : line;

  const formatted = body
    .split(PRESERVED_SPAN)
    .map((part, i) => (i % 2 === 1 ? formatPreservedSpan(part) : formatPlainSegment(part)))
    .join("");

  return `${prefix}${formatted}`;
}

export function formatConstraintsForDisplay(raw: string): string {
  let inCodeFence = false;
  return raw
    .split("\n")
    .map((line) => {
      if (/^\s*```/.test(line)) {
        inCodeFence = !inCodeFence;
        return line;
      }
      if (inCodeFence || !line.trim()) return line;
      return formatLine(line);
    })
    .join("\n");
}
