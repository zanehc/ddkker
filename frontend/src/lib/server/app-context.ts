import "server-only";
import { headers } from "next/headers";
import { isAppUserAgent } from "@/lib/app-context";

export function isNativeAppRequest(): boolean {
  return isAppUserAgent(headers().get("user-agent"));
}
