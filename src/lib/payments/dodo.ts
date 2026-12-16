import DodoPayments from "dodopayments";
import { env } from "~/env";

const createDodoClient = () =>
  new DodoPayments({
    bearerToken: env.DODO_API_KEY,
    environment:
      (process.env.DODO_PAYMENTS_ENVIRONMENT as "test_mode" | "live_mode") ||
      "test_mode",
  });

const globalForDodo = globalThis as unknown as {
  dodo: DodoPayments | undefined;
};

export const dodo = globalForDodo.dodo ?? createDodoClient();

if (process.env.NODE_ENV !== "production") globalForDodo.dodo = dodo;
