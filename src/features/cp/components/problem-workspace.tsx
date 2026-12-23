"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { runSamples, submitSolution } from "@/lib/actions/cp";
import { openVerdictGuide } from "@/lib/cp/verdict-guide";
import { useCodeEditor } from "@/hooks/use-code-editor";
import { useCooldown } from "@/hooks/use-cooldown";
import { useI18n } from "@/hooks/use-i18n";
import { CodeEditorPanel } from "@/features/cp/components/code-editor-panel";
import { ResultsPanel } from "@/features/cp/components/results-panel";
import type { ActionResult } from "@/types";
import type { ProblemWorkspaceProps, SubmissionOutcome } from "@/types/cp";

// Left column: the statement (server-rendered) above the editor. Right column: results and history.
// The right column's sticky position lives in features/cp/styles/problem.css.
export function ProblemWorkspace({ problemId, team, statement, recent, cooldownSeconds }: ProblemWorkspaceProps) {
  const { t } = useI18n();
  const editor = useCodeEditor(problemId, team);
  const cooldown = useCooldown();
  const [result, setResult] = useState<SubmissionOutcome | null>(null);
  const [running, startRun] = useTransition();
  const [submitting, startSubmit] = useTransition();

  // Every verdict is explained in a toast; the panel keeps the details.
  function report(outcome: SubmissionOutcome) {
    setResult(outcome);
    const title = t(`cp.verdict.${outcome.verdict}.title`);
    const description = `${t("cp.passed", { passed: outcome.passed, total: outcome.total })}. ${t(`cp.verdict.${outcome.verdict}.description`)}`;
    if (outcome.verdict === "accepted") toast.success(title, { description });
    else
      toast.error(title, {
        description,
        duration: 10000,
        action: { label: t("cp.viewGuide"), onClick: () => openVerdictGuide(outcome.verdict) },
      });
  }

  // Uncaught, a dropped connection would replace the editor, the timer and the monitor with the error page.
  const connectionLost = (): ActionResult<SubmissionOutcome> => ({ ok: false, message: "cp.errors.connectionLost" });

  function run() {
    startRun(async () => {
      const response = await runSamples({ problemId, language: editor.language, sourceCode: editor.code }).catch(connectionLost);
      if (response.ok) report(response.data);
      else toast.error(t(response.message, response.params), { duration: 10000 });
    });
  }

  function submit() {
    startSubmit(async () => {
      const sentAt = Date.now();
      const response = await submitSolution({ problemId, language: editor.language, sourceCode: editor.code }).catch(connectionLost);
      if (response.ok) {
        report(response.data);
        // The server counts from arrival, so the time spent judging is already part of the wait.
        cooldown.start(Math.max(0, cooldownSeconds - Math.floor((Date.now() - sentAt) / 1000)));
      } else {
        toast.error(t(response.message, response.params), { duration: 10000 });
        if (response.message === "cp.errors.cooldown" && response.params?.seconds) cooldown.start(Number(response.params.seconds));
      }
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="min-w-0 space-y-6">
        {statement}
        <CodeEditorPanel
          language={editor.language}
          onLanguageChange={editor.setLanguage}
          code={editor.code}
          onCodeChange={editor.setCode}
          onReset={editor.reset}
          onRun={run}
          onSubmit={submit}
          running={running}
          submitting={submitting}
          cooldownLeft={cooldown.left}
        />
      </div>
      <div className="cp-problem__aside lg:self-start">
        <ResultsPanel result={result} recent={recent} pending={running || submitting} />
      </div>
    </div>
  );
}
