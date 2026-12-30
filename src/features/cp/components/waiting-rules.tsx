import { CircleCheckIcon, FileTextIcon } from "lucide-react";
import { GUIDEBOOK_URL } from "@/lib/event-info";
import { getT } from "@/lib/i18n/get-dictionary";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { CodeText } from "@/features/cp/components/code-text";
import type { WaitingRulesProps } from "@/types/cp";

const SECTIONS = {
  preliminary: [
    { title: "zoom", items: ["camera", "twoCameras", "name", "shareScreen", "twibbon"] },
    { title: "rules", items: ["reRegister", "oneDevice", "noHelp"] },
  ],
  final: [
    { title: "arrival", items: ["uniform", "gather"] },
    { title: "deviceTeam", items: ["login", "noSwap"] },
    { title: "rules", items: ["noHelp"] },
  ],
} as const;
const PAUSE_ITEMS = ["stay", "keepTab", "wait"] as const;
const LANGUAGES = [
  { id: "cpp", name: "C++", version: "GCC 9.2.0" },
  { id: "java", name: "Java", version: "OpenJDK 13.0.1" },
  { id: "python", name: "Python", version: "3.8.1" },
] as const;

// The waiting room's right column: what to do before the start, or during a pause.
export function WaitingRules({ lang, round, paused }: WaitingRulesProps) {
  const t = getT(lang);
  // The final is played on site, so there is no Zoom to stay on.
  const pauseItems = round === "final" ? PAUSE_ITEMS.filter((item) => item !== "stay") : PAUSE_ITEMS;
  const list = (keys: readonly string[], prefix: string) => (
    <ul className="space-y-2">
      {keys.map((key) => (
        <li key={key} className="flex gap-2">
          <CircleCheckIcon aria-hidden className="text-primary mt-0.5 size-4 shrink-0" />
          <span className="min-w-0">
            <CodeText text={t(`${prefix}.${key}`)} />
          </span>
        </li>
      ))}
    </ul>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t(paused ? "cp.waiting.duringPause" : "cp.waiting.beforeStart")}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {paused ? (
          list(pauseItems, "cp.waiting.pause")
        ) : (
          <>
            {SECTIONS[round].map((section) => (
              <section key={section.title} className="space-y-2">
                <h3 className="text-muted-foreground text-xs font-medium">{t(`cp.waiting.sections.${section.title}`)}</h3>
                {list(section.items, "cp.waiting.rules")}
              </section>
            ))}
            <section className="space-y-2">
              <h3 className="text-muted-foreground text-xs font-medium">{t("cp.waiting.sections.format")}</h3>
              {LANGUAGES.map((language) => (
                <div key={language.id}>
                  <p>
                    <span className="font-semibold">{language.name}</span>{" "}
                    <span className="text-muted-foreground">{language.version}</span>
                  </p>
                  <p className="text-muted-foreground text-xs">
                    <CodeText text={t(`cp.waiting.format.${language.id}`)} />
                  </p>
                </div>
              ))}
            </section>
            <Separator />
            <div className="space-y-2">
              <p className="text-muted-foreground text-xs">{t("cp.waiting.guidebookNote")}</p>
              {GUIDEBOOK_URL && (
                <a href={GUIDEBOOK_URL} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline" })}>
                  <FileTextIcon />
                  {t("cp.waiting.openGuidebook")}
                </a>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
