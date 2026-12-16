-- RenameColumn: payments.dodo_payment_id -> stripe_session_id (preserves data)
ALTER TABLE "payments" RENAME COLUMN "dodo_payment_id" TO "stripe_session_id";

-- AddColumn: payments.stripe_payment_intent_id
ALTER TABLE "payments" ADD COLUMN "stripe_payment_intent_id" TEXT;

-- DropColumn: users.dodo_customer_id (no Stripe equivalent needed)
ALTER TABLE "users" DROP COLUMN "dodo_customer_id";

-- Rename the unique index to match the new column name
ALTER INDEX "payments_dodo_payment_id_key" RENAME TO "payments_stripe_session_id_key";
