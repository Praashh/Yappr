import { api, HydrateClient } from "~/trpc/server";
import SettingsClient from "./SettingsClient";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  await Promise.allSettled([api.user.me.prefetch()]);

  return (
    <HydrateClient>
      <SettingsClient />
    </HydrateClient>
  );
}
