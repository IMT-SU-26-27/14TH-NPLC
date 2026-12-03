import type { CpProblem } from "@/types/cp";
import type { Locale } from "@/types/i18n";

// A problem in the reader's language (Kenneth, 2 Dec 2026): the English text when the reader is in English and the
// field was translated; the Indonesian text otherwise, field by field.
const pick = (lang: Locale, id: string, en: string | undefined) => (lang === "en" && en ? en : id);

export function problemTitle(p: Pick<CpProblem, "title"> & Partial<Pick<CpProblem, "title_en">>, lang: Locale): string {
  return pick(lang, p.title, p.title_en);
}

export function problemText(
  p: Pick<CpProblem, "statement" | "input_format" | "output_format" | "constraints" | "statement_en" | "input_format_en" | "output_format_en" | "constraints_en">,
  lang: Locale,
) {
  return {
    statement: pick(lang, p.statement, p.statement_en),
    inputFormat: pick(lang, p.input_format, p.input_format_en),
    outputFormat: pick(lang, p.output_format, p.output_format_en),
    constraints: pick(lang, p.constraints, p.constraints_en),
  };
}
