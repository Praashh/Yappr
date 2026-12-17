import { api, HydrateClient } from "~/trpc/server";
import DashboardClient from "./DashboardClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  await Promise.allSettled([
    api.user.me.prefetch(),
    api.conversation.list.prefetch(),
    api.learn.progress.prefetch(),
  ]);

  return (
    <HydrateClient>
      <DashboardClient />
    </HydrateClient>
  );
}
