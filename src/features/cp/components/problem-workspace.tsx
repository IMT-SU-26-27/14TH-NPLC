"use client";

import { useState, useTransition } from "react";
import { runSamples, submitSolution } from "@/lib/actions/cp";
import { getContestClosed, setContestClosed } from "@/lib/cp/contest-closed";
import { JudgingContext } from "@/lib/cp/judging-context";
import { cn } from "@/lib/utils";
import { useCodeEditor } from "@/hooks/use-code-editor";
import { useContestClosed } from "@/hooks/use-contest-closed";
import { useContestEnd } from "@/hooks/use-contest-end";
import { useCooldown } from "@/hooks/use-cooldown";
import { useI18n } from "@/hooks/use-i18n";
import { useMediaQuery } from "@/hooks/use-media-query";
import { usePanelSize } from "@/hooks/use-panel-size";
import { useProblemPanelWidth } from "@/hooks/use-problem-panel-width";
import { ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CodeEditorPanel } from "@/features/cp/components/code-editor-panel";
import { PanelDivider } from "@/features/cp/components/panel-divider";
import { ResultsPanel } from "@/features/cp/components/results-panel";
import { ResultsStack } from "@/features/cp/components/results-stack";
import type { ActionResult } from "@/types";
import type { JudgeKind, JudgeReport, JudgeRequest, ProblemWorkspaceProps, SubmissionOutcome, WorkspaceTab } from "@/types/cp";

const TABS: WorkspaceTab[] = ["problem", "code", "result"];

// From 1024px: the statement (server-rendered) on the left, the editor above the results on the right, with dividers
// to drag between them. "Enlarge" only hides the statement in this tab: the browser's own fullscreen is the contest's
// (leaving it counts as a warning), so neither that API nor the Esc key is used here. Below 1024px: three tabs.
export function ProblemWorkspace({ problemId, letter, team, switcher, warnings, statement, recent, cooldownSeconds, limits, bestPoints, endsAt }: ProblemWorkspaceProps) {
  const { t } = useI18n();
  const editor = useCodeEditor(problemId, team);
  const cooldown = useCooldown();
  useContestEnd(endsAt);
  const closed = useContestClosed();
  const desktop = useMediaQuery("(min-width: 1024px)", true);
  const width = useProblemPanelWidth(desktop);
  const height = usePanelSize("nplc:cp:editor-height", "65%", desktop);
  const [report, setReport] = useState<JudgeReport | null>(null);
  const [request, setRequest] = useState<JudgeRequest | null>(null);
  const [enlarged, setEnlarged] = useState(false);
  const [tab, setTab] = useState<WorkspaceTab>("problem");
  const [running, startRun] = useTransition();
  const [submitting, startSubmit] = useTransition();
  const pending = running || submitting ? request : null;

  // Uncaught, a dropped connection would replace the editor, the timer and the monitor with the error page.
  const connectionLost = (): ActionResult<SubmissionOutcome> => ({ ok: false, message: "cp.errors.connectionLost" });

  function show(sent: JudgeRequest, response: ActionResult<SubmissionOutcome>) {
    if (!response.ok && response.message === "cp.errors.disqualified") setContestClosed("disqualified");
    setReport(
      response.ok
        ? {
            ok: true,
            outcome: response.data,
            language: sent.language,
            sentAt: new Date(sent.sentAt).toISOString(),
            afterEnd: getContestClosed() !== null,
          }
        : { ok: false, request: sent, waitedMs: Date.now() - sent.sentAt, message: response.message, params: response.params },
    );
  }

  function begin(kind: JudgeKind): JudgeRequest {
    const sent = { kind, number: (recent[0]?.number ?? 0) + 1, language: editor.language, sentAt: Date.now() };
    setTab("result");
    setRequest(sent);
    return sent;
  }

  function run() {
    const sent = begin("run");
    startRun(async () => {
      show(sent, await runSamples({ problemId, language: editor.language, sourceCode: editor.code }).catch(connectionLost));
    });
  }

  function submit() {
    const sent = begin("submit");
    // The server counts the wait from when the code arrives, so it runs while the code is judged.
    cooldown.start(cooldownSeconds);
    startSubmit(async () => {
      const response = await submitSolution({ problemId, language: editor.language, sourceCode: editor.code }).catch(connectionLost);
      show(sent, response);
      if (response.ok) {
        // Set again from the clock: timers slow down in a page left in the background.
        cooldown.start(Math.max(0, cooldownSeconds - Math.floor((Date.now() - sent.sentAt) / 1000)));
      } else if (response.message === "cp.errors.cooldown" && response.params?.seconds) {
        cooldown.start(Number(response.params.seconds));
      } else if (response.message !== "cp.errors.connectionLost") {
        // Refused without being judged, so the server does not hold the team to a wait.
        cooldown.start(0);
      }
    });
  }

  const problemPanel = <JudgingContext value={pending?.kind === "submit" ? pending.number : null}>{statement}</JudgingContext>;
  const codePanel = (
    <CodeEditorPanel
      language={editor.language}
      onLanguageChange={editor.setLanguage}
      code={editor.code}
      onCodeChange={editor.setCode}
      letter={letter}
      onReset={editor.reset}
      onRun={run}
      onSubmit={submit}
      pending={pending?.kind ?? null}
      cooldownLeft={cooldown.left}
      cooldownSeconds={cooldownSeconds}
      enlarged={enlarged}
      closed={closed}
      onToggleEnlarged={desktop ? () => setEnlarged((value) => !value) : undefined}
    />
  );
  const results = { report, recent, pending, limits, bestPoints, closed, cooldownSeconds, onSubmitAgain: submit };

  if (!desktop) {
    return (
      <Tabs value={tab} onValueChange={(value) => setTab(value as WorkspaceTab)} className="min-h-[calc(100dvh-10.125rem)] gap-3">
        <div className="-mx-4 -mt-2 space-y-2 border-b px-4 pb-2">
          {switcher}
          <TabsList aria-label={t("cp.contest.tabs.label")} className="bg-accent h-12! w-full">
            {TABS.map((value) => (
              <TabsTrigger key={value} value={value} className="data-active:bg-card">
                {t(`cp.contest.tabs.${value}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {warnings}
        <TabsContent value="problem">{problemPanel}</TabsContent>
        {/* Kept mounted, so the editor keeps its undo history and cursor while the problem is read. */}
        {/* Fills what the notice above leaves of the window, so Run and Submit are on screen without scrolling. */}
        <TabsContent value="code" keepMounted className="flex min-h-80 flex-col">
          {codePanel}
        </TabsContent>
        <TabsContent value="result">
          <ResultsStack {...results} />
        </TabsContent>
      </Tabs>
    );
  }

  return (
    <>
      <div className="flex min-h-10 shrink-0 items-center gap-x-3 xl:gap-x-6">
        {switcher}
        {warnings}
      </div>
      <ResizablePanelGroup
        disabled={enlarged}
        onLayoutChanged={width.onLayoutChanged}
        className={cn("min-h-0 flex-1", enlarged && "[&>#cp-code-panel]:flex-1! [&>#cp-problem-divider]:hidden [&>#cp-problem-panel]:hidden!")}
      >
        <ResizablePanel
          id="cp-problem-panel"
          panelRef={width.panelRef}
          defaultSize={width.defaultSize}
          minSize={320}
          groupResizeBehavior="preserve-pixel-size"
          className="p-px"
        >
          {problemPanel}
        </ResizablePanel>
        <PanelDivider id="cp-problem-divider" label={t("cp.contest.code.resize")} onReset={width.reset} />
        <ResizablePanel id="cp-code-panel" minSize={440}>
          <ResizablePanelGroup orientation="vertical" onLayoutChanged={height.onLayoutChanged}>
            <ResizablePanel id="cp-editor-panel" panelRef={height.panelRef} defaultSize={height.defaultSize} minSize={200} className="p-px">
              {codePanel}
            </ResizablePanel>
            <PanelDivider id="cp-editor-divider" label={t("cp.contest.code.resizeHeight")} onReset={height.reset} />
            <ResizablePanel id="cp-results-panel" minSize={140} className="p-px">
              <ResultsPanel {...results} />
            </ResizablePanel>
          </ResizablePanelGroup>
        </ResizablePanel>
      </ResizablePanelGroup>
    </>
  );
}
