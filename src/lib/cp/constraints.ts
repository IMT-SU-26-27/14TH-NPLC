export type CodeConstraintConfig = {
  maxCodeBytes: number | null;
  forbiddenPatterns: string[];
};

export type CodeConstraintViolation =
  | { kind: "max_code_bytes"; actualBytes: number; maxBytes: number }
  | { kind: "forbidden_pattern"; pattern: string };

export function parseForbiddenPatterns(raw: string): string[] {
  return raw
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 30);
}

export function checkCodeConstraints(sourceCode: string, config: CodeConstraintConfig): CodeConstraintViolation | null {
  if (config.maxCodeBytes !== null) {
    const actualBytes = new TextEncoder().encode(sourceCode).length;
    if (actualBytes > config.maxCodeBytes) {
      return { kind: "max_code_bytes", actualBytes, maxBytes: config.maxCodeBytes };
    }
  }

  for (const pattern of config.forbiddenPatterns) {
    const trimmed = pattern.trim();
    if (!trimmed) continue;
    if (sourceCode.includes(trimmed)) {
      return { kind: "forbidden_pattern", pattern: trimmed };
    }
  }

  return null;
}
