import { test } from "node:test";
import assert from "node:assert/strict";
import { pushSubscriptionSchema } from "./push.ts";

const accepts = (endpoint: string) =>
  pushSubscriptionSchema.safeParse({ endpoint, keys: { p256dh: "x", auth: "x" }, locale: "id" }).success;

test("a push subscription is only accepted for a browser's push service", () => {
  for (const endpoint of [
    "https://fcm.googleapis.com/fcm/send/abc:def",
    "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://web.push.apple.com/QAbc",
    "https://db5p.notify.windows.com/w/?token=abc",
  ]) {
    assert.equal(accepts(endpoint), true, endpoint);
  }
  for (const endpoint of [
    "http://fcm.googleapis.com/fcm/send/abc",
    "https://fcm.googleapis.com.example.com/x",
    "https://fcm.googleapis.com@127.0.0.1/x",
    "https://evilpush.apple.com/x",
    "https://127.0.0.1/x",
    "not a url",
  ]) {
    assert.equal(accepts(endpoint), false, endpoint);
  }
});
