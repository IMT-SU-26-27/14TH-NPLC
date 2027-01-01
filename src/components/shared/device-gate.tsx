import { PhoneIcon } from "lucide-react";
import { useI18n } from "@/hooks/use-i18n";
import { contactFor, whatsappUrl } from "@/lib/event-info";
import { Card, CardContent } from "@/components/ui/card";
import type { DeviceGateProps } from "@/types/team-device";

// Layout of the screens that stand in for the contest pages: another device holds the team, or another tab is open.
export function DeviceGate({ competitionType, bar, icon, title, lead, children, actions, hint }: DeviceGateProps) {
  const { t } = useI18n();
  const contact = contactFor(competitionType);

  return (
    <>
      {bar}
      <main className="flex flex-1 flex-col items-center px-3 py-6 sm:px-4 sm:pt-18">
        <div className="w-full max-w-[38rem] space-y-5">
          <Card className="sm:[--card-spacing:--spacing(8)]">
            <CardContent>
              <div aria-hidden className="bg-accent text-accent-foreground flex size-8 items-center justify-center rounded-md [&_svg]:size-4">
                {icon}
              </div>
              <div role="status" aria-live="polite" className="mt-3 space-y-2">
                <h1 className="font-heading text-xl font-semibold sm:text-2xl">{title}</h1>
                <p className="text-muted-foreground">{lead}</p>
              </div>
              {children}
              {actions && <div className="mt-4 flex flex-col gap-2 sm:flex-row">{actions}</div>}
              {hint && <p className="text-muted-foreground mt-3 text-xs">{hint}</p>}
            </CardContent>
          </Card>
          {contact && (
            <p className="text-muted-foreground flex items-start gap-2 text-[13px] sm:text-sm">
              <PhoneIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
              <span>
                {t("cp.device.help", { label: contact.label, name: contact.name })}{" "}
                <a
                  href={whatsappUrl(contact.whatsapp)}
                  target="_blank"
                  rel="noreferrer"
                  className="text-foreground font-mono underline underline-offset-3"
                >
                  {contact.display}
                </a>
              </span>
            </p>
          )}
        </div>
      </main>
    </>
  );
}
