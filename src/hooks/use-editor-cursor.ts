"use client";

import { useState } from "react";
import type { OnMount } from "@monaco-editor/react";

// Line and column of the Monaco cursor, for the editor's status bar.
export function useEditorCursor() {
  const [cursor, setCursor] = useState({ line: 1, column: 1 });

  const onMount: OnMount = (editor) => {
    editor.onDidChangeCursorPosition(({ position }) => setCursor({ line: position.lineNumber, column: position.column }));
  };

  return { cursor, onMount };
}
