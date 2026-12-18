import type { Instrumentation } from "next";

export async function register() {
  // No-op: server-side PostHog client is instantiated per-capture in posthog-server.ts
}

export const onRequestError: Instrumentation.onRequestError = async (
  err,
  request,
  context,
) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { captureServerException } = await import("~/lib/posthog-server");
  await captureServerException(err, undefined, {
    path: request.path,
    method: request.method,
    routerKind: context.routerKind,
    routePath: context.routePath,
    routeType: context.routeType,
  });
};
