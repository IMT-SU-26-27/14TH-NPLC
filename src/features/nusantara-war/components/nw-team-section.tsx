import Link from "next/link";
import { redirect } from "next/navigation";
import { BanIcon, MapIcon, MapPinIcon } from "lucide-react";
import { requireUser } from "@/lib/data/auth";
import { getNwMyTeam, getNwSeen } from "@/lib/data/nusantara-war";
import { localePath } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";
import { getT } from "@/lib/i18n/get-dictionary";
import { formatMoney } from "@/lib/nusantara-war/format";
import { qrSvg, rallyQrPayload } from "@/lib/rally/qr";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NwClock } from "@/features/nusantara-war/components/nw-clock";
import { NwHealth } from "@/features/nusantara-war/components/nw-health";
import { NwTeamAssets } from "@/features/nusantara-war/components/nw-team-assets";
import { NwTeamLive } from "@/features/nusantara-war/components/nw-team-live";
import { NwTeamNews } from "@/features/nusantara-war/components/nw-team-news";
import { NwTeamQr } from "@/features/nusantara-war/components/nw-team-qr";
import { NwTeamTabs } from "@/features/nusantara-war/components/nw-team-tabs";
import type { LangProps } from "@/types/i18n";

export async function NwTeamSection({ lang }: LangProps) {
  const t = getT(lang);
  await requireUser("/nusantara-war");
  const seen = await getNwSeen();
  const team = await getNwMyTeam();
  if (!team) redirect(localePath(lang, "/dashboard"));
  const svg = await qrSvg(rallyQrPayload(team.qr_token));

  return (
    <div className="space-y-5">
      <NwTeamLive registrationId={team.registration_id} seen={seen} />
      <NwClock clock={team.clock} />
      {team.disqualified && (
        <Alert variant="destructive">
          <BanIcon />
          <AlertTitle>{t("dashboard.disqualifiedTitle")}</AlertTitle>
          <AlertDescription>{t("dashboard.disqualifiedContact")}</AlertDescription>
        </Alert>
      )}
      <Card>
        <CardHeader>
          <CardTitle className="text-xl wrap-anywhere">
            <h1>{team.name}</h1>
          </CardTitle>
          <CardDescription className="font-mono text-base">{team.code}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <p className="text-muted-foreground text-sm">{t("nw.team.cash")}</p>
            <p className="text-4xl font-semibold tracking-tight tabular-nums">{formatMoney(team.cash)}</p>
          </div>
          <NwHealth hp={team.hp} maxHp={team.max_hp} shield={team.shield} />
          <NwTeamQr code={team.code} svg={svg} />
        </CardContent>
      </Card>
      {team.post && (
        <Alert>
          <MapPinIcon />
          <AlertTitle>{t("nw.team.atPost", { post: team.post.name })}</AlertTitle>
          {team.post.explanation && <AlertDescription className="whitespace-pre-line">{team.post.explanation}</AlertDescription>}
        </Alert>
      )}
      <Link prefetch={false} href={localePath(lang, "/nusantara-war/regions")} className={cn(buttonVariants({ variant: "outline", className: "h-11 w-full" }))}>
        <MapIcon />
        {t("nw.world.open")}
      </Link>
      <NwTeamTabs
        registrationId={team.registration_id}
        notifications={team.notifications}
        assets={<NwTeamAssets team={team} lang={lang} />}
        news={<NwTeamNews team={team} lang={lang} />}
      />
    </div>
  );
}
