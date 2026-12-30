import type { CodeTextProps } from "@/types/cp";

// A dictionary string with `code` spans between backticks.
export function CodeText({ text }: CodeTextProps) {
  return text.split("`").map((part, i) =>
    i % 2 ? (
      <code key={i} className="font-mono break-words">
        {part}
      </code>
    ) : (
      part
    ),
  );
}
