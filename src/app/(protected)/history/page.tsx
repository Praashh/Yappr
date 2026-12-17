import { api, HydrateClient } from "~/trpc/server";
import HistoryClient from "./HistoryClient";

export const dynamic = "force-dynamic";

export default async function HistoryPage() {
  await Promise.allSettled([
    api.conversation.list.prefetch(),
    api.translator.list.prefetch(),
  ]);

  return (
    <HydrateClient>
      <HistoryClient />
    </HydrateClient>
  );
}
