"use client";

import { useRef, useState, useTransition } from "react";
import { CheckCircle2Icon, InfoIcon, PlusIcon, ShieldCheckIcon, Trash2Icon, XCircleIcon } from "lucide-react";
import { toast } from "sonner";
import { saveProblem, validateTestCases } from "@/lib/actions/admin-cp";
import { parseForbiddenPatterns } from "@/lib/cp/constraints";
import { CP_LANGUAGE_ORDER, CP_MAX_TIME_LIMIT_MS, languageMemoryLimitKb, languageTimeLimitMs } from "@/lib/cp/time-limit";
import { useI18n } from "@/hooks/use-i18n";
import { useTestCases } from "@/hooks/use-test-cases";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
import { CP_DIFFICULTIES, CP_LANGUAGES, CP_ROUNDS } from "@/lib/validations/cp";
import type { FieldErrors } from "@/types";
import type { CpDifficulty, CpLanguage, CpRound, ProblemFormProps, TestCaseValidationResult } from "@/types/cp";

export function ProblemForm({ competitionId, problem }: ProblemFormProps) {
  const { t, href, fieldErrors } = useI18n();
  const [pending, startTransition] = useTransition();
  const [validating, startValidating] = useTransition();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [statement, setStatement] = useState(problem?.statement ?? "");
  const [statementEn, setStatementEn] = useState(problem?.statement_en ?? "");
  const [validatorLanguage, setValidatorLanguage] = useState<CpLanguage>(problem?.validator_language ?? "python");
  const [validatorCode, setValidatorCode] = useState(problem?.validator_code ?? "");
  const [validationResults, setValidationResults] = useState<TestCaseValidationResult[] | null>(null);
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
  const languageItems = CP_LANGUAGES.map((value) => ({ value, label: value.toUpperCase() }));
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

  // Pasted text this long would push the form past its 1 MB request limit: it has to come in as a .txt.
  function pastedTooLong() {
    const tooLong = tests.cases.some((c) => c.input.length > TEST_CASE_INLINE_MAX_CHARS || c.expectedOutput.length > TEST_CASE_INLINE_MAX_CHARS);
    if (tooLong) toast.error(t("admin.cp.form.testTooLongToPaste"));
    return tooLong;
  }

  // A request that fails on the way (connection lost, body refused) must not replace the form with the error page.
  const requestFailed = () => ({ ok: false as const, message: "errors.generic", params: undefined, fieldErrors: undefined });

  function handleValidateTests() {
    if (pastedTooLong()) return;
    startValidating(async () => {
      const result = await validateTestCases({
        problemId: problem?.id,
        validatorLanguage,
        validatorCode,
        testCases: tests.cases.map((c) => ({
          id: c.id,
          input: c.input,
          inputFile: c.inputFile?.publicId,
          keepInput: c.inputKeptChars !== undefined,
        })),
      }).catch(requestFailed);
      if (result.ok) {
        setValidationResults(result.data);
        const allValid = result.data.every((r) => r.valid);
        if (allValid) toast.success(t(result.message ?? "admin.cp.validatorPassed"));
        else toast.error(t(result.message ?? "admin.cp.validatorFailed"));
      } else {
        toast.error(t(result.message, result.params));
      }
    });
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const maxCodeBytesRaw = String(data.get("maxCodeBytes") ?? "").trim();
    const forbiddenPatternsRaw = String(data.get("forbiddenPatterns") ?? "");
    // Saving now would store the old value, or an empty one, instead of the file on its way.
    if (e.currentTarget.querySelector("[data-uploading]")) {
      toast.error(t("admin.cp.form.testUploading"));
      return;
    }
    if (pastedTooLong()) return;
    startTransition(async () => {
      const result = await saveProblem({
        id: problem?.id,
        updatedAt: problem?.updated_at,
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
        timeLimitsMs: {
          cpp: Number(data.get("timeLimitMs_cpp")),
          java: Number(data.get("timeLimitMs_java")),
          python: Number(data.get("timeLimitMs_python")),
        },
        memoryLimitsKb: {
          cpp: Number(data.get("memoryLimitKb_cpp")),
          java: Number(data.get("memoryLimitKb_java")),
          python: Number(data.get("memoryLimitKb_python")),
        },
        points: Number(data.get("points")),
        isPublished: published,
        validatorLanguage: validatorCode.trim() ? validatorLanguage : null,
        validatorCode,
        maxCodeBytes: maxCodeBytesRaw ? Number(maxCodeBytesRaw) : null,
        forbiddenPatterns: parseForbiddenPatterns(forbiddenPatternsRaw),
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
      }).catch(requestFailed);
      if (result.ok) {
        setErrors({});
        toast.success(t(result.message ?? "admin.cp.problemSaved"));
        if (!problem) {
          // A full load: the client router keeps this page's state, so the next "New problem" would open filled in.
          window.location.replace(href(`/admin/cp/problems/${result.data.id}`));
          // Stay pending until the page is gone, so a second click cannot create the problem twice.
          await new Promise(() => {});
        }
      } else {
        setErrors(result.fieldErrors ?? {});
        toast.error(t(result.message, result.params));
      }
    });
  }

  return (
    // inert while saving: that can take minutes in the judge queue, and what is typed meanwhile would not be saved.
    <form onSubmit={handleSubmit} inert={pending} className="space-y-6 inert:opacity-60">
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
            <div className="space-y-3 rounded-lg border p-4">
              {CP_LANGUAGE_ORDER.map((lang) => {
                const defaultTime = problem
                  ? languageTimeLimitMs(problem, lang)
                  : lang === "cpp"
                    ? 1000
                    : lang === "java"
                      ? 2000
                      : 5000;
                const defaultMemory = problem ? languageMemoryLimitKb(problem, lang) : 262144;
                return (
                  <div key={lang} className="grid items-end gap-4 sm:grid-cols-[6rem_1fr_1fr]">
                    <p className="pb-2 text-sm font-medium">{t(`cp.languages.${lang}`)}</p>
                    <Field data-invalid={!!errors[`timeLimitsMs.${lang}`]}>
                      <FieldLabel htmlFor={`timeLimitMs_${lang}`}>{t("admin.cp.form.timeLimit")}</FieldLabel>
                      <Input
                        id={`timeLimitMs_${lang}`}
                        name={`timeLimitMs_${lang}`}
                        type="number"
                        min={100}
                        max={CP_MAX_TIME_LIMIT_MS}
                        step={100}
                        defaultValue={defaultTime}
                        required
                      />
                      <FieldError errors={fieldErrors(errors[`timeLimitsMs.${lang}`])} />
                    </Field>
                    <Field data-invalid={!!errors[`memoryLimitsKb.${lang}`]}>
                      <FieldLabel htmlFor={`memoryLimitKb_${lang}`}>{t("admin.cp.form.memoryLimit")}</FieldLabel>
                      <Input
                        id={`memoryLimitKb_${lang}`}
                        name={`memoryLimitKb_${lang}`}
                        type="number"
                        min={16384}
                        max={512000}
                        step={1024}
                        defaultValue={defaultMemory}
                        required
                      />
                      <FieldError errors={fieldErrors(errors[`memoryLimitsKb.${lang}`])} />
                    </Field>
                  </div>
                );
              })}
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
          <CardTitle>{t("admin.cp.form.validationTitle")}</CardTitle>
          <CardDescription>{t("admin.cp.form.validationLead")}</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <div className="grid gap-6 sm:grid-cols-[12rem_1fr]">
              <Field>
                <FieldLabel htmlFor="validatorLanguage">{t("admin.cp.form.validatorLanguage")}</FieldLabel>
                <Select items={languageItems} value={validatorLanguage} onValueChange={(v) => v && setValidatorLanguage(v as CpLanguage)}>
                  <SelectTrigger id="validatorLanguage" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {languageItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field data-invalid={!!errors.maxCodeBytes}>
                <FieldLabel htmlFor="maxCodeBytes">{t("admin.cp.form.maxCodeBytes")}</FieldLabel>
                <Input
                  id="maxCodeBytes"
                  name="maxCodeBytes"
                  type="number"
                  min={64}
                  max={65536}
                  defaultValue={problem?.max_code_bytes ?? ""}
                  placeholder="65536"
                />
                <FieldDescription>{t("admin.cp.form.maxCodeBytesHint")}</FieldDescription>
                <FieldError errors={fieldErrors(errors.maxCodeBytes)} />
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="validatorCode">{t("admin.cp.form.validatorCode")}</FieldLabel>
              <Textarea
                id="validatorCode"
                value={validatorCode}
                onChange={(e) => {
                  setValidatorCode(e.target.value);
                  setValidationResults(null);
                }}
                rows={5}
                className="min-h-28 font-mono text-xs"
                placeholder={"import sys\nn = int(sys.stdin.readline())\nassert 1 <= n <= 10**5"}
              />
              <FieldDescription>{t("admin.cp.form.validatorCodeHint")}</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="forbiddenPatterns">{t("admin.cp.form.forbiddenPatterns")}</FieldLabel>
              <Textarea
                id="forbiddenPatterns"
                name="forbiddenPatterns"
                defaultValue={(problem?.forbidden_patterns ?? []).join("\n")}
                rows={2}
                className="font-mono text-xs"
                placeholder={"sort(\nimport os"}
              />
              <FieldDescription>{t("admin.cp.form.forbiddenPatternsHint")}</FieldDescription>
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("admin.cp.form.testCases")}</CardTitle>
          <CardDescription>{t("admin.cp.form.testCasesLead")}</CardDescription>
          <CardAction className="flex items-center gap-2">
            {validatorCode.trim() && (
              <Button type="button" variant="outline" size="sm" onClick={handleValidateTests} disabled={validating || pending}>
                {validating ? <Spinner /> : <ShieldCheckIcon />}
                {validating ? t("admin.cp.form.validatingTests") : t("admin.cp.form.validateTests")}
              </Button>
            )}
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
            {tests.cases.map((c, i) => {
              const check = validationResults?.[i];
              return (
                <FieldGroup key={c.key} className="gap-4 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <p className="font-medium">{t("cp.test", { n: i + 1 })}</p>
                      {check && (
                        <Badge variant={check.valid ? "secondary" : "destructive"} className="gap-1">
                          {check.valid ? <CheckCircle2Icon className="size-3" /> : <XCircleIcon className="size-3" />}
                          {check.valid ? t("admin.cp.form.testValid") : t("admin.cp.form.testInvalid")}
                        </Badge>
                      )}
                    </div>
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
                  {check && !check.valid && check.error && (
                    <Alert variant="destructive">
                      <XCircleIcon />
                      <AlertDescription className="font-mono text-xs whitespace-pre-wrap">{check.error}</AlertDescription>
                    </Alert>
                  )}
                  <div className="grid gap-4 md:grid-cols-2">
                    <TestCaseValueField
                      id={`in-${c.key}`}
                      label={t("admin.cp.form.input")}
                      value={c.input}
                      file={c.inputFile}
                      keptChars={c.inputKeptChars}
                      onText={(input) => {
                        tests.update(c.key, { input, inputFile: undefined, inputKeptChars: undefined });
                        setValidationResults(null);
                      }}
                      onFile={(inputFile) => {
                        tests.update(c.key, { inputFile, input: "", inputKeptChars: undefined });
                        setValidationResults(null);
                      }}
                      onClear={() => {
                        tests.update(c.key, { inputFile: undefined, input: "", inputKeptChars: undefined });
                        setValidationResults(null);
                      }}
                    />
                    <TestCaseValueField
                      id={`out-${c.key}`}
                      label={t("admin.cp.form.expectedOutput")}
                      value={c.expectedOutput}
                      file={c.outputFile}
                      keptChars={c.outputKeptChars}
                      required
                      onText={(expectedOutput) => tests.update(c.key, { expectedOutput, outputFile: undefined, outputKeptChars: undefined })}
                      onFile={(outputFile) => tests.update(c.key, { outputFile, expectedOutput: "", outputKeptChars: undefined })}
                      onClear={() => tests.update(c.key, { outputFile: undefined, expectedOutput: "", outputKeptChars: undefined })}
                    />
                  </div>
                </FieldGroup>
              );
            })}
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
