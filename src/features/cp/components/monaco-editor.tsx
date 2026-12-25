"use client";

import { useEffect, useState } from "react";
import Editor, { loader, type EditorProps } from "@monaco-editor/react";
import { useEffectsActive } from "@/hooks/use-effects-active";
import { Textarea } from "@/components/ui/textarea";

// Monaco is downloaded from a CDN. On a network that blocks it, a plain text field takes its place, so a team can still
// write and submit.
//
// Next keeps visited routes in <Activity>: leaving a page runs the editor's cleanup, which disposes it, but its ref survives.
// Coming back would then call setModel on the disposed editor and crash the page, so mount a fresh editor instead.
export function MonacoEditor(props: EditorProps) {
  const active = useEffectsActive();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const loading = loader.init();
    loading.catch((error) => setFailed(error?.type !== "cancelation"));
    return () => loading.cancel();
  }, []);

  if (failed) {
    return (
      <Textarea
        aria-label={props.options?.ariaLabel ?? props.language}
        value={props.value}
        readOnly={props.options?.readOnly}
        onChange={(event) => props.onChange?.(event.target.value, undefined as never)}
        spellCheck={false}
        autoCapitalize="off"
        className="resize-y rounded-none border-0 font-mono"
        style={{ height: props.height }}
      />
    );
  }

  if (!active) return <div style={{ height: props.height }}>{props.loading}</div>;
  return <Editor {...props} />;
}
