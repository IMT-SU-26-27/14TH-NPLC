"use client";

import { Maximize2Icon, Minimize2Icon, PlayIcon, SendIcon, TimerIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { MONACO_LANGUAGE } from "@/lib/cp/templates";
import { defineMonacoTheme, MONACO_THEME } from "@/lib/cp/monaco-theme";
import { CP_LANGUAGE_ORDER } from "@/lib/cp/time-limit";
import { useEditorCursor } from "@/hooks/use-editor-cursor";
import { useI18n } from "@/hooks/use-i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { MonacoEditor } from "@/features/cp/components/monaco-editor";
import { ResetCodeButton } from "@/features/cp/components/reset-code-button";
import type { CodeEditorPanelProps, CpLanguage } from "@/types/cp";

// Fills its parent, which sets the height.
export function CodeEditorPanel({
  language,
  onLanguageChange,
  code,
  onCodeChange,
  letter,
  onReset,
  onRun,
  onSubmit,
  pending,
  cooldownLeft,
  cooldownSeconds,
  enlarged = false,
  onToggleEnlarged,
}: CodeEditorPanelProps) {
  const { t } = useI18n();
  const { cursor, onMount } = useEditorCursor();
  const items = CP_LANGUAGE_ORDER.map((value) => ({
    value,
    label: (
      <>
        {t(`cp.contest.code.languages.${value}`)}{" "}
        <span className="text-muted-foreground">({t(`cp.contest.code.compilers.${value}`)})</span>
      </>
    ),
  }));
  const toggleLabel = t(enlarged ? "cp.contest.code.shrink" : "cp.contest.code.enlarge");
  const busy = pending !== null;
  const wait = `${Math.floor(cooldownLeft / 60)}:${String(cooldownLeft % 60).padStart(2, "0")}`;

  return (
    <Card className="h-full gap-0 py-0">
      <CardHeader className="flex flex-row flex-wrap items-center gap-2 border-b px-2.5 py-2">
        <Select items={items} value={language} onValueChange={(value) => onLanguageChange(value as CpLanguage)}>
          <SelectTrigger className="w-44 max-md:min-w-0 max-md:flex-1 max-md:data-[size=default]:h-11" aria-label={t("cp.contest.code.language")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <ResetCodeButton letter={letter} language={language} compact={cooldownLeft > 0} onReset={onReset} />
        {onToggleEnlarged && (
          <Button variant="ghost" onClick={onToggleEnlarged} aria-label={toggleLabel} title={toggleLabel}>
            {enlarged ? <Minimize2Icon /> : <Maximize2Icon />}
            {/* Icon only while the toolbar is narrow, or has the cooldown to show too. */}
            <span className={cn("@max-[39rem]/card-header:hidden", cooldownLeft > 0 && "@max-[48rem]/card-header:hidden")}>{toggleLabel}</span>
          </Button>
        )}
        <div className="ml-auto flex items-center gap-2 max-md:w-full max-md:[&>button]:h-11 max-md:[&>button]:flex-1">
          {cooldownLeft > 0 && (
            <span className="text-muted-foreground text-xs @max-[46rem]/card-header:hidden">
              {t("cp.contest.code.cooldown", { seconds: cooldownSeconds })}
            </span>
          )}
          <Button variant="outline" className="bg-card" onClick={onRun} disabled={busy}>
            {pending === "run" ? <Spinner /> : <PlayIcon />}
            {t("cp.contest.code.run")}
          </Button>
          <Button onClick={onSubmit} disabled={busy || cooldownLeft > 0} className="tabular-nums">
            {cooldownLeft > 0 ? <TimerIcon /> : pending === "submit" ? <Spinner /> : <SendIcon />}
            {cooldownLeft > 0
              ? t("cp.contest.code.cooldownButton", { time: wait })
              : t(pending === "submit" ? "cp.contest.code.sending" : "cp.contest.code.submit")}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="relative min-h-0 flex-1 px-0">
        <div className="absolute inset-0">
          <MonacoEditor
            height="100%"
            language={MONACO_LANGUAGE[language]}
            theme={MONACO_THEME}
            beforeMount={defineMonacoTheme}
            onMount={onMount}
            value={code}
            onChange={(value) => onCodeChange(value ?? "")}
            loading={<Skeleton className="m-4 h-[calc(100%-2rem)] w-full" />}
            options={{
              minimap: { enabled: false },
              fontSize: 13,
              lineHeight: 21,
              lineNumbersMinChars: 3,
              fontFamily: "var(--font-geist-mono), ui-monospace, monospace",
              scrollBeyondLastLine: false,
              automaticLayout: true,
              tabSize: 4,
              padding: { top: 8 },
              bracketPairColorization: { enabled: false },
              scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
            }}
          />
        </div>
      </CardContent>
      <CardFooter className="bg-card-muted text-muted-foreground justify-between gap-3 px-3 py-1.5 text-xs">
        <p className="min-w-0">
          {t("cp.contest.code.autosave")}
          {language === "java" && ` · ${t("cp.javaHint")}`}
        </p>
        <p className="shrink-0 font-mono tabular-nums">{t("cp.contest.code.position", cursor)}</p>
      </CardFooter>
    </Card>
  );
}
