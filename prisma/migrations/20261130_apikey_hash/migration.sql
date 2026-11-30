-- API key hashing: plaintext keys không còn được lưu. Backfill key nào đang có
-- bằng sha256 (pgcrypto), rồi key column chỉ giữ prefix hiển thị.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

ALTER TABLE "ApiKey" ADD COLUMN IF NOT EXISTS "keyHash" TEXT;

UPDATE "ApiKey" SET "keyHash" = encode(digest("key", 'sha256'), 'hex') WHERE "keyHash" IS NULL;

-- key column thu nhỏ còn prefix hiển thị — plaintext không còn nằm trong DB
UPDATE "ApiKey" SET "key" = left("key", 12);

CREATE UNIQUE INDEX IF NOT EXISTS "ApiKey_keyHash_key" ON "ApiKey"("keyHash");
