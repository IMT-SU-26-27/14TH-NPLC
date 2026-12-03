"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { InfoIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { saveProblem } from "@/lib/actions/admin-cp";
import { useI18n } from "@/hooks/use-i18n";
import { useTestCases } from "@/hooks/use-test-cases";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Markdown } from "@/components/shared/markdown";
import { TestCaseValueField } from "@/features/cp/components/test-case-value-field";
import { TEST_CASE_INLINE_MAX_CHARS } from "@/lib/upload-limits";
import { ProblemImageButton } from "@/features/cp/components/problem-image-button";
import { CP_DIFFICULTIES, CP_ROUNDS } from "@/lib/validations/cp";
import type { FieldErrors } from "@/types";
import type { CpDifficulty, CpRound, ProblemFormProps } from "@/types/cp";

export function ProblemForm({ competitionId, problem }: ProblemFormProps) {
  const { t, href, fieldErrors } = useI18n();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [statement, setStatement] = useState(problem?.statement ?? "");
  const [statementEn, setStatementEn] = useState(problem?.statement_en ?? "");
  const statementRef = useRef<HTMLTextAreaElement>(null);

  // Puts an uploaded image at the cursor, as a paragraph of its own.
  function insertIntoStatement(markdown: string) {
    const at = statementRef.current?.selectionStart ?? statement.length;
    setStatement((s) => {
      const before = s.slice(0, at).replace(/\s+$/, "");
      const after = s.slice(at).replace(/^\s+/, "");
      return [before, markdown, after].filter(Boolean).join("\n\n");
    });
  }
  const [published, setPublished] = useState(problem?.is_published ?? false);
  const [difficulty, setDifficulty] = useState<CpDifficulty>(problem?.difficulty ?? "easy");
  const [round, setRound] = useState<CpRound>(problem?.round ?? "preliminary");
  const roundItems = CP_ROUNDS.map((value) => ({ value, label: t(`admin.cp.round.${value}`) }));
  const difficultyItems = CP_DIFFICULTIES.map((value) => ({ value, label: t(`cp.difficulty.${value}`) }));
  const tests = useTestCases(
    (problem?.testCases ?? []).map((c) => ({
      id: c.id,
      input: c.input,
      expectedOutput: c.expected_output,
      inputKeptChars: c.inputChars,
      outputKeptChars: c.outputChars,
      isSample: c.is_sample,
    })),
  );

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    // Pasted text this long would push the form past its 1 MB request limit: it has to come in as a .txt.
    if (tests.cases.some((c) => c.input.length > TEST_CASE_INLINE_MAX_CHARS || c.expectedOutput.length > TEST_CASE_INLINE_MAX_CHARS)) {
      toast.error(t("admin.cp.form.testTooLongToPaste"));
      return;
    }
    startTransition(async () => {
      const result = await saveProblem({
        id: problem?.id,
        competitionId,
        level: Number(data.get("level")),
        round,
        difficulty,
        title: String(data.get("title") ?? ""),
        statement,
        inputFormat: String(data.get("inputFormat") ?? ""),
        outputFormat: String(data.get("outputFormat") ?? ""),
        constraints: String(data.get("constraints") ?? ""),
        titleEn: String(data.get("titleEn") ?? ""),
        statementEn,
        inputFormatEn: String(data.get("inputFormatEn") ?? ""),
        outputFormatEn: String(data.get("outputFormatEn") ?? ""),
        constraintsEn: String(data.get("constraintsEn") ?? ""),
        timeLimitMs: Number(data.get("timeLimitMs")),
        memoryLimitKb: Number(data.get("memoryLimitKb")),
        points: Number(data.get("points")),
        isPublished: published,
        testCases: tests.cases.map((c) => ({
          id: c.id,
          input: c.input,
          expectedOutput: c.expectedOutput,
          inputFile: c.inputFile?.publicId,
          outputFile: c.outputFile?.publicId,
          keepInput: c.inputKeptChars !== undefined,
          keepOutput: c.outputKeptChars !== undefined,
          isSample: c.isSample,
        })),
      });
      if (result.ok) {
        setErrors({});
        toast.success(t(result.message ?? "admin.cp.problemSaved"));
        if (!problem) router.replace(href(`/admin/cp/problems/${result.data.id}`));
      } else {
        setErrors(result.fieldErrors ?? {});
        toast.error(t(result.message, result.params));
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t("admin.cp.form.details")}</CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-[10rem_7rem_9rem_1fr_7rem]">
              <Field data-invalid={!!errors.round}>
                <FieldLabel htmlFor="round">{t("admin.cp.form.round")}</FieldLabel>
                <Select items={roundItems} value={round} onValueChange={(v) => v && setRound(v as CpRound)}>
                  <SelectTrigger id="round" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {roundItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError errors={fieldErrors(errors.round)} />
              </Field>
              <Field data-invalid={!!errors.level}>
                <FieldLabel htmlFor="level">{t("admin.cp.form.level")}</FieldLabel>
                <Input id="level" name="level" type="number" min={1} defaultValue={problem?.level ?? 1} required />
                <FieldError errors={fieldErrors(errors.level)} />
              </Field>
              <Field data-invalid={!!errors.difficulty}>
                <FieldLabel htmlFor="difficulty">{t("admin.cp.form.difficulty")}</FieldLabel>
                <Select items={difficultyItems} value={difficulty} onValueChange={(v) => v && setDifficulty(v as CpDifficulty)}>
                  <SelectTrigger id="difficulty" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {difficultyItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError errors={fieldErrors(errors.difficulty)} />
              </Field>
              <Field data-invalid={!!errors.title}>
                <FieldLabel htmlFor="title">{t("admin.cp.form.titleLabel")}</FieldLabel>
                <Input id="title" name="title" defaultValue={problem?.title} maxLength={120} required />
                <FieldError errors={fieldErrors(errors.title)} />
              </Field>
              <Field data-invalid={!!errors.points}>
                <FieldLabel htmlFor="points">{t("admin.cp.form.points")}</FieldLabel>
                <Input id="points" name="points" type="number" min={1} defaultValue={problem?.points ?? 100} required />
                <FieldError errors={fieldErrors(errors.points)} />
              </Field>
            </div>
            <Field data-invalid={!!errors.statement}>
              <FieldLabel htmlFor="statement">{t("admin.cp.form.statement")}</FieldLabel>
              <Tabs defaultValue="write" className="gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <TabsList>
                    <TabsTrigger value="write">{t("admin.cp.form.write")}</TabsTrigger>
                    <TabsTrigger value="preview">{t("admin.cp.form.preview")}</TabsTrigger>
                  </TabsList>
                  <ProblemImageButton onInsert={insertIntoStatement} />
                </div>
                <TabsContent value="write">
                  <Textarea ref={statementRef} id="statement" value={statement} onChange={(e) => setStatement(e.target.value)} rows={10} className="min-h-60 font-mono text-sm" />
                </TabsContent>
                <TabsContent value="preview" className="min-h-40 rounded-lg border p-4">
                  <Markdown>{statement}</Markdown>
                </TabsContent>
              </Tabs>
              <FieldDescription>{t("admin.cp.form.statementHint")}</FieldDescription>
              <FieldError errors={fieldErrors(errors.statement)} />
            </Field>
            <div className="grid gap-6 md:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="inputFormat">{t("admin.cp.form.inputFormat")}</FieldLabel>
                <Textarea id="inputFormat" name="inputFormat" defaultValue={problem?.input_format} rows={3} />
              </Field>
              <Field>
                <FieldLabel htmlFor="outputFormat">{t("admin.cp.form.outputFormat")}</FieldLabel>
                <Textarea id="outputFormat" name="outputFormat" defaultValue={problem?.output_format} rows={3} />
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="constraints">{t("admin.cp.form.constraints")}</FieldLabel>
              <Textarea id="constraints" name="constraints" defaultValue={problem?.constraints} rows={2} />
              <FieldDescription>{t("admin.cp.form.constraintsHint")}</FieldDescription>
            </Field>
            <div className="grid gap-6 sm:grid-cols-2">
              <Field data-invalid={!!errors.timeLimitMs}>
                <FieldLabel htmlFor="timeLimitMs">{t("admin.cp.form.timeLimit")}</FieldLabel>
                <Input id="timeLimitMs" name="timeLimitMs" type="number" min={100} max={3000} step={100} defaultValue={problem?.time_limit_ms ?? 1000} required />
                <FieldDescription>{t("admin.cp.form.timeLimitHint")}</FieldDescription>
                <FieldError errors={fieldErrors(errors.timeLimitMs)} />
              </Field>
              <Field data-invalid={!!errors.memoryLimitKb}>
                <FieldLabel htmlFor="memoryLimitKb">{t("admin.cp.form.memoryLimit")}</FieldLabel>
                <Input id="memoryLimitKb" name="memoryLimitKb" type="number" min={16384} max={512000} step={1024} defaultValue={problem?.memory_limit_kb ?? 262144} required />
                <FieldError errors={fieldErrors(errors.memoryLimitKb)} />
              </Field>
            </div>
            <Field orientation="horizontal">
              <Switch id="isPublished" checked={published} onCheckedChange={setPublished} />
              <FieldContent>
                <FieldLabel htmlFor="isPublished">{t("admin.cp.form.publish")}</FieldLabel>
                <FieldDescription>{t("admin.cp.form.publishHint")}</FieldDescription>
              </FieldContent>
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("admin.cp.form.english")}</CardTitle>
          <CardDescription>{t("admin.cp.form.englishLead")}</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field data-invalid={!!errors.titleEn}>
              <FieldLabel htmlFor="titleEn">{t("admin.cp.form.titleLabel")}</FieldLabel>
              <Input id="titleEn" name="titleEn" defaultValue={problem?.title_en} maxLength={120} lang="en" />
              <FieldError errors={fieldErrors(errors.titleEn)} />
            </Field>
            <Field>
              <FieldLabel htmlFor="statementEn">{t("admin.cp.form.statement")}</FieldLabel>
              <Tabs defaultValue="write" className="gap-2">
                <TabsList>
                  <TabsTrigger value="write">{t("admin.cp.form.write")}</TabsTrigger>
                  <TabsTrigger value="preview">{t("admin.cp.form.preview")}</TabsTrigger>
                </TabsList>
                <TabsContent value="write">
                  <Textarea id="statementEn" lang="en" value={statementEn} onChange={(e) => setStatementEn(e.target.value)} rows={10} className="min-h-60 font-mono text-sm" />
                </TabsContent>
                <TabsContent value="preview" className="min-h-40 rounded-lg border p-4" lang="en">
                  <Markdown>{statementEn}</Markdown>
                </TabsContent>
              </Tabs>
            </Field>
            <div className="grid gap-6 md:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="inputFormatEn">{t("admin.cp.form.inputFormat")}</FieldLabel>
                <Textarea id="inputFormatEn" name="inputFormatEn" lang="en" defaultValue={problem?.input_format_en} rows={3} />
              </Field>
              <Field>
                <FieldLabel htmlFor="outputFormatEn">{t("admin.cp.form.outputFormat")}</FieldLabel>
                <Textarea id="outputFormatEn" name="outputFormatEn" lang="en" defaultValue={problem?.output_format_en} rows={3} />
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="constraintsEn">{t("admin.cp.form.constraints")}</FieldLabel>
              <Textarea id="constraintsEn" name="constraintsEn" lang="en" defaultValue={problem?.constraints_en} rows={2} />
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("admin.cp.form.testCases")}</CardTitle>
          <CardDescription>{t("admin.cp.form.testCasesLead")}</CardDescription>
          <CardAction>
            <Button type="button" variant="outline" size="sm" onClick={tests.add} disabled={tests.full}>
              <PlusIcon />
              {t("admin.cp.form.addTest")}
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="space-y-4">
          {problem && (
            <Alert>
              <InfoIcon />
              <AlertDescription>{t("admin.cp.form.replaceWarning")}</AlertDescription>
            </Alert>
          )}
          <FieldError errors={fieldErrors(errors.testCases)} />
          <div className="divide-y rounded-lg border">
            {tests.cases.map((c, i) => (
              <FieldGroup key={c.key} className="gap-4 p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-medium">{t("cp.test", { n: i + 1 })}</p>
                  <div className="flex items-center gap-3">
                    <Field orientation="horizontal" className="w-auto">
                      <Switch id={`sample-${c.key}`} checked={c.isSample} onCheckedChange={(v) => tests.update(c.key, { isSample: v })} />
                      <FieldLabel htmlFor={`sample-${c.key}`}>{t("admin.cp.form.isSample")}</FieldLabel>
                    </Field>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("admin.cp.form.removeTest", { n: i + 1 })}
                      disabled={tests.cases.length === 1}
                      onClick={() => tests.remove(c.key)}
                    >
                      <Trash2Icon />
                    </Button>
                  </div>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <TestCaseValueField
                    id={`in-${c.key}`}
                    label={t("admin.cp.form.input")}
                    value={c.input}
                    file={c.inputFile}
                    keptChars={c.inputKeptChars}
                    onText={(input) => tests.update(c.key, { input })}
                    onFile={(inputFile) => tests.update(c.key, { inputFile, input: "", inputKeptChars: undefined })}
                    onClear={() => tests.update(c.key, { inputFile: undefined, input: "", inputKeptChars: undefined })}
                  />
                  <TestCaseValueField
                    id={`out-${c.key}`}
                    label={t("admin.cp.form.expectedOutput")}
                    value={c.expectedOutput}
                    file={c.outputFile}
                    keptChars={c.outputKeptChars}
                    required
                    onText={(expectedOutput) => tests.update(c.key, { expectedOutput })}
                    onFile={(outputFile) => tests.update(c.key, { outputFile, expectedOutput: "", outputKeptChars: undefined })}
                    onClear={() => tests.update(c.key, { outputFile: undefined, expectedOutput: "", outputKeptChars: undefined })}
                  />
                </div>
              </FieldGroup>
            ))}
          </div>
        </CardContent>
      </Card>

      <Button type="submit" size="lg" disabled={pending}>
        {pending && <Spinner />}
        {t("admin.cp.form.save")}
      </Button>
    </form>
  );
}
