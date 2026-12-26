import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";
import { requireUser } from "@/lib/data/auth";
import { getNwPosState, getNwSeen } from "@/lib/data/nusantara-war";
import { localePath } from "@/lib/i18n/config";
import { getT } from "@/lib/i18n/get-dictionary";
import { resolveLang } from "@/lib/i18n/server";
import { uuidSchema } from "@/lib/validations/admin";
import { buttonVariants } from "@/components/ui/button";
import { NwPostStation } from "@/features/nusantara-war/components/nw-post-station";
import type { NwPostPageProps } from "@/types/nusantara-war";

export async function NwPostSection({ params }: NwPostPageProps) {
  const lang = await resolveLang(params);
  const t = getT(lang);
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  await requireUser(`/lo/nusantara-war/posts/${id}`);
  const seen = await getNwSeen(["game"]);
  const state = await getNwPosState(id);
  if (!state) notFound();

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Link prefetch={false} href={localePath(lang, "/lo")} className={buttonVariants({ variant: "ghost", size: "sm", className: "-ml-2" })}>
          <ArrowLeftIcon />
          {t("nw.lo.all")}
        </Link>
        <h1 className="font-heading text-2xl font-semibold tracking-tight">{state.post.name}</h1>
        {state.post.location && <p className="text-muted-foreground">{state.post.location}</p>}
      </div>
      <NwPostStation initial={state} seen={seen} />
    </div>
  );
}
