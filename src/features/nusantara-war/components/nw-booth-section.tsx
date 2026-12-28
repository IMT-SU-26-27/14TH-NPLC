import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";
import { requireUser } from "@/lib/data/auth";
import { getNwCatalog, getNwSeen } from "@/lib/data/nusantara-war";
import { localePath } from "@/lib/i18n/config";
import { getT } from "@/lib/i18n/get-dictionary";
import { resolveLang } from "@/lib/i18n/server";
import { nwBoothNameSchema } from "@/lib/validations/nusantara-war";
import { buttonVariants } from "@/components/ui/button";
import { NwBoothStation } from "@/features/nusantara-war/components/nw-booth-station";
import type { NwBoothPageProps } from "@/types/nusantara-war";

export async function NwBoothSection({ params }: NwBoothPageProps) {
  const lang = await resolveLang(params);
  const t = getT(lang);
  const booth = nwBoothNameSchema.safeParse((await params).booth);
  if (!booth.success) notFound();
  await requireUser(`/lo/nusantara-war/booths/${booth.data}`);
  const seen = await getNwSeen(["game"]);
  const catalog = await getNwCatalog(booth.data);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Link prefetch={false} href={localePath(lang, "/lo")} className={buttonVariants({ variant: "ghost", size: "sm", className: "-ml-2" })}>
          <ArrowLeftIcon />
          {t("nw.lo.all")}
        </Link>
        <h1 className="font-heading text-2xl font-semibold tracking-tight">{t("nw.lo.booth", { booth: t(`nw.booth.${booth.data}`) })}</h1>
      </div>
      <NwBoothStation booth={booth.data} initial={catalog} seen={seen} />
    </div>
  );
}
