import { api, HydrateClient } from "~/trpc/server";
import ConversationClient from "./ConversationClient";

export const dynamic = "force-dynamic";

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  await Promise.allSettled([
    api.user.me.prefetch(),
    api.conversation.get.prefetch({ id }),
  ]);

  return (
    <HydrateClient>
      <ConversationClient />
    </HydrateClient>
  );
}
