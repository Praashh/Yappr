import "server-only";

import { AccessToken, AgentDispatchClient } from "livekit-server-sdk";
import { env } from "~/env";

export async function createParticipantToken(
  roomName: string,
  identity: string,
  name?: string,
): Promise<string> {
  const at = new AccessToken(env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET, {
    identity,
    name,
    ttl: "30m",
  });

  at.addGrant({
    roomJoin: true,
    room: roomName,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
  });

  return at.toJwt();
}

export async function dispatchTranslatorAgent(
  roomName: string,
  metadata: Record<string, unknown>,
) {
  const client = new AgentDispatchClient(env.LIVEKIT_URL);
  return client.createDispatch(roomName, "yappr-translator", {
    metadata: JSON.stringify(metadata),
  });
}
