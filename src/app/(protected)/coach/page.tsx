import { api, HydrateClient } from "~/trpc/server";
import CoachClient from "./CoachClient";

export const dynamic = "force-dynamic";

export default async function CoachPage() {
  await Promise.allSettled([
    api.user.me.prefetch(),
    api.scenario.list.prefetch(),
    api.learn.progress.prefetch(),
  ]);

  return (
    <HydrateClient>
      <CoachClient />
    </HydrateClient>
  );
}
