"use client";

import { LockIcon, Maximize2Icon, Minimize2Icon } from "lucide-react";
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
import { JudgeButtons } from "@/features/cp/components/judge-buttons";
import { MonacoEditor } from "@/features/cp/components/monaco-editor";
import { ResetCodeButton } from "@/features/cp/components/reset-code-button";
import type { CodeEditorPanelProps, CpLanguage } from "@/types/cp";

// Fills its parent, which sets the height. On phones (no enlarge button) Run and Submit sit under the editor.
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
  closed,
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
  const phone = !onToggleEnlarged;
  const buttons = <JudgeButtons pending={pending} cooldownLeft={cooldownLeft} onRun={onRun} onSubmit={onSubmit} closed={closed !== null} />;

  const editor = (
    <Card className={cn("gap-0 py-0", phone ? "min-h-0 flex-1" : "h-full")}>
      <CardHeader className="flex flex-row flex-wrap items-center gap-2 border-b px-2.5 py-2">
        <Select items={items} value={language} onValueChange={(value) => onLanguageChange(value as CpLanguage)}>
          <SelectTrigger className={phone ? "min-w-0 flex-1 data-[size=default]:h-11" : "w-44"} aria-label={t("cp.contest.code.language")}>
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
        <ResetCodeButton
          letter={letter}
          language={language}
          className={phone ? "h-11" : undefined}
          // Icon only while the toolbar is narrow, so Run and Submit stay on its line.
          labelClassName={phone ? undefined : cn("@max-[28rem]/card-header:hidden", cooldownLeft > 0 && "@max-[39rem]/card-header:hidden")}
          disabled={closed !== null}
          onReset={onReset}
        />
        {onToggleEnlarged && (
          <Button variant="ghost" onClick={onToggleEnlarged} aria-label={toggleLabel} title={toggleLabel}>
            {enlarged ? <Minimize2Icon /> : <Maximize2Icon />}
            {/* Icon only while the toolbar is narrow, or has the cooldown to show too. */}
            <span className={cn("@max-[39rem]/card-header:hidden", cooldownLeft > 0 && "@max-[48rem]/card-header:hidden")}>{toggleLabel}</span>
          </Button>
        )}
        {!phone && (
          <div className="ml-auto flex items-center gap-2">
            {cooldownLeft > 0 && !closed && (
              <span className="text-muted-foreground text-xs @max-[46rem]/card-header:hidden">
                {t("cp.contest.code.cooldown", { seconds: cooldownSeconds })}
              </span>
            )}
            {buttons}
          </div>
        )}
      </CardHeader>
      {closed && (
        <p role="status" className="bg-accent flex shrink-0 items-center gap-1.5 border-b px-3 py-1.5 text-xs">
          <LockIcon aria-hidden className="size-3.5" />
          {t(closed === "disqualified" ? "cp.contest.code.readOnlyDisqualified" : "cp.contest.code.readOnly")}
        </p>
      )}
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
              readOnly: closed !== null,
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
          {t(phone ? "cp.contest.code.autosaveShort" : "cp.contest.code.autosave")}
          {language === "java" && ` · ${t("cp.javaHint")}`}
        </p>
        <p className="shrink-0 font-mono tabular-nums">{t(phone ? "cp.contest.code.line" : "cp.contest.code.position", cursor)}</p>
      </CardFooter>
    </Card>
  );

  if (!phone) return editor;
  return (
    <div className="flex flex-1 flex-col gap-3">
      {editor}
      <div className="grid shrink-0 grid-cols-2 gap-2 *:h-11">{buttons}</div>
      {cooldownSeconds > 0 && (
        <p className="text-muted-foreground text-center text-xs">{t("cp.contest.code.cooldownNote", { seconds: cooldownSeconds })}</p>
      )}
    </div>
  );
}
