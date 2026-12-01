"use client";

import { useState } from "react";
import { toast } from "sonner";
import { BellRingIcon, SmartphoneIcon } from "lucide-react";
import { usePushNotifications } from "@/hooks/use-push-notifications";
import { useI18n } from "@/hooks/use-i18n";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

const DISMISS_KEY = "nplc:push-prompt-dismissed";
// "Not now" hides the prompt for a week, and after the third time for good (the Profile switch stays).
const ASK_AGAIN_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_DISMISSALS = 3;

function readDismissals(): { count: number; at: number } {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(DISMISS_KEY) ?? "null");
    if (value && typeof value === "object" && "count" in value && "at" in value) {
      return { count: Number(value.count) || 0, at: Number(value.at) || 0 };
    }
    // Before the weekly re-ask the key held "1".
    return { count: value === 1 ? 1 : 0, at: 0 };
  } catch {
    return { count: 0, at: 0 };
  }
}

function isDismissed() {
  if (typeof window === "undefined") return false;
  const { count, at } = readDismissals();
  return count >= MAX_DISMISSALS || Date.now() - at < ASK_AGAIN_MS;
}

// Nudge, while a team waits for its review, to turn on notifications for the result. Hidden once they turn them on or
// block them. On an iPhone browser tab push needs the site on the Home Screen first, so the nudge explains that instead.
export function PushPrompt() {
  const { t } = useI18n();
  const push = usePushNotifications();
  const [dismissed, setDismissed] = useState(isDismissed);

  const needsInstall = push.support === "needs-install";
  const undecided = push.support === "supported" && !push.subscribed && push.permission === "default";
  if (dismissed || !(needsInstall || undecided)) return null;

  function dismiss() {
    try {
      window.localStorage.setItem(DISMISS_KEY, JSON.stringify({ count: readDismissals().count + 1, at: Date.now() }));
    } catch {
      // Private mode: the prompt just comes back next visit.
    }
    setDismissed(true);
  }

  async function enable() {
    const result = await push.enable();
    if (result.ok) toast.success(t(result.message ?? "push.enabled"));
    else toast.error(t(result.message));
  }

  return (
    <Alert>
      {needsInstall ? <SmartphoneIcon /> : <BellRingIcon />}
      <AlertTitle>{t(needsInstall ? "push.installTitle" : "push.promptTitle")}</AlertTitle>
      <AlertDescription>
        {needsInstall && <p>{t("push.install")}</p>}
        <div className="mt-2 flex flex-wrap gap-2">
          {!needsInstall && (
            <Button size="sm" onClick={enable} disabled={push.busy}>
              {push.busy && <Spinner />}
              {t("push.turnOn")}
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={dismiss}>
            {t("push.notNow")}
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}
