import { PostHog } from "posthog-node";

import { env } from "~/env";

function getServerPostHogKey(): string | undefined {
  if (env.NODE_ENV !== "production") return undefined;
  return env.POSTHOG_PROJECT_TOKEN ?? env.NEXT_PUBLIC_POSTHOG_KEY;
}

function createPostHogServerClient(): PostHog | null {
  const token = getServerPostHogKey();
  if (!token) return null;

  return new PostHog(token, {
    host: env.POSTHOG_HOST ?? env.NEXT_PUBLIC_POSTHOG_HOST,
    flushAt: 1,
    flushInterval: 0,
  });
}

/**
 * Capture a server-side analytics event and flush immediately (serverless-safe).
 */
export async function captureServerEvent(params: {
  distinctId: string;
  event: string;
  properties?: Record<string, unknown>;
}) {
  const client = createPostHogServerClient();
  if (!client) return;

  try {
    client.capture({
      distinctId: params.distinctId,
      event: params.event,
      properties: params.properties,
    });
    await client.shutdown();
  } catch (err) {
    console.warn("[POSTHOG] Failed to capture server event:", err);
  }
}

/**
 * Capture a server-side exception in PostHog Error Tracking and flush immediately.
 */
export async function captureServerException(
  error: unknown,
  distinctId?: string,
  properties?: Record<string, unknown>,
) {
  const client = createPostHogServerClient();
  if (!client) return;

  try {
    client.captureException(error, { distinctId, properties });
    await client.shutdown();
  } catch (err) {
    console.warn("[POSTHOG] Failed to capture server exception:", err);
  }
}
