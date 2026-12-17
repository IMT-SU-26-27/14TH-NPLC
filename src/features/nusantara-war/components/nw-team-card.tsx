import { getT } from "@/lib/i18n/get-dictionary";
import { qrSvg, rallyQrPayload } from "@/lib/rally/qr";
import type { NwTeamCardProps } from "@/types/nusantara-war";

// One printed team card: the code booths type when the QR will not scan, and the QR the team also has on its phone.
export async function NwTeamCard({ team, lang }: NwTeamCardProps) {
  const t = getT(lang);
  const svg = await qrSvg(rallyQrPayload(team.qr_token));

  return (
    <article className="bg-card flex min-w-0 break-inside-avoid items-center gap-4 rounded-[14px] p-4 ring-1 ring-foreground/10 print:rounded-none print:ring-foreground/40">
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-mono text-5xl font-semibold tracking-wider">{team.code}</p>
        <p className="font-heading truncate text-lg font-semibold">{team.team_name}</p>
        {team.school && <p className="text-muted-foreground truncate text-sm">{team.school}</p>}
        <p className="text-muted-foreground pt-2 text-xs">{t("nw.admin.cards.hint")}</p>
      </div>
      {/* Generated on the server from the team's own token. */}
      <div
        role="img"
        aria-label={t("nw.admin.cards.qr", { code: team.code })}
        className="size-36 shrink-0 bg-white [&_svg]:size-full"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    </article>
  );
}
