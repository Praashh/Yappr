-- CreateEnum
CREATE TYPE "ConversationMode" AS ENUM ('LEARN', 'PRACTICE');

-- CreateEnum
CREATE TYPE "UserLevel" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED');

-- CreateEnum
CREATE TYPE "TranslationSessionStatus" AS ENUM ('ACTIVE', 'ENDED');

-- AlterTable
ALTER TABLE "conversations" ADD COLUMN     "mode" "ConversationMode" NOT NULL DEFAULT 'PRACTICE',
ADD COLUMN     "native_language" TEXT NOT NULL DEFAULT 'en';

-- AlterTable
ALTER TABLE "messages" ADD COLUMN     "translation" TEXT;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "level" "UserLevel" NOT NULL DEFAULT 'BEGINNER',
ADD COLUMN     "native_language" TEXT,
ADD COLUMN     "target_language" TEXT;

-- CreateTable
CREATE TABLE "learning_progress" (
    "id" TEXT NOT NULL,
    "user_id" INTEGER NOT NULL,
    "language" TEXT NOT NULL,
    "step_slug" TEXT NOT NULL,
    "best_score" INTEGER NOT NULL DEFAULT 0,
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "learning_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "translation_sessions" (
    "id" TEXT NOT NULL,
    "user_id" INTEGER NOT NULL,
    "my_language" TEXT NOT NULL,
    "their_language" TEXT NOT NULL,
    "status" "TranslationSessionStatus" NOT NULL DEFAULT 'ACTIVE',
    "duration_seconds" INTEGER NOT NULL DEFAULT 0,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_at" TIMESTAMP(3),

    CONSTRAINT "translation_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "learning_progress_user_id_language_idx" ON "learning_progress"("user_id", "language");

-- CreateIndex
CREATE UNIQUE INDEX "learning_progress_user_id_language_step_slug_key" ON "learning_progress"("user_id", "language", "step_slug");

-- CreateIndex
CREATE INDEX "translation_sessions_user_id_idx" ON "translation_sessions"("user_id");

-- AddForeignKey
ALTER TABLE "learning_progress" ADD CONSTRAINT "learning_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "translation_sessions" ADD CONSTRAINT "translation_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
