-- 1. Chuẩn hóa username và xử lý trùng lặp (nếu có) trên dữ liệu cũ trước khi thêm UNIQUE
UPDATE "User"
SET "username" = TRIM("username")
WHERE "username" <> TRIM("username");

WITH ranked AS (
  SELECT
    id,
    "userId",
    username,
    ROW_NUMBER() OVER (PARTITION BY LOWER(username) ORDER BY id ASC) AS rn
  FROM "User"
)
UPDATE "User" u
SET username = LEFT(r.username, 22) || '_' || RIGHT(r."userId", 6)
FROM ranked r
WHERE u.id = r.id AND r.rn > 1;

-- 2. Chuẩn hóa email hiện có và đồng bộ email từ Teacher / Student sang User.email
UPDATE "User"
SET "email" = LOWER(TRIM("email"))
WHERE "email" IS NOT NULL;

WITH teacher_emails AS (
  SELECT
    t."userId",
    LOWER(TRIM(t.email)) AS clean_email,
    ROW_NUMBER() OVER (PARTITION BY LOWER(TRIM(t.email)) ORDER BY t."teacherId" ASC) AS rn
  FROM "Teacher" t
  WHERE t.email IS NOT NULL AND TRIM(t.email) <> ''
)
UPDATE "User" u
SET email = te.clean_email
FROM teacher_emails te
WHERE u."userId" = te."userId"
  AND u.email IS NULL
  AND te.rn = 1
  AND NOT EXISTS (
    SELECT 1 FROM "User" u2 WHERE LOWER(u2.email) = te.clean_email
  );

WITH student_emails AS (
  SELECT
    s."userId",
    LOWER(TRIM(s.email)) AS clean_email,
    ROW_NUMBER() OVER (PARTITION BY LOWER(TRIM(s.email)) ORDER BY s."studentId" ASC) AS rn
  FROM "Student" s
  WHERE s.email IS NOT NULL AND TRIM(s.email) <> ''
)
UPDATE "User" u
SET email = se.clean_email
FROM student_emails se
WHERE u."userId" = se."userId"
  AND u.email IS NULL
  AND se.rn = 1
  AND NOT EXISTS (
    SELECT 1 FROM "User" u2 WHERE LOWER(u2.email) = se.clean_email
  );

-- 3. Cho phép password nhận NULL (tài khoản chỉ dùng Google) và thêm cột googleId
ALTER TABLE "User" ALTER COLUMN "password" DROP NOT NULL;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "googleId" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "User_username_key" ON "User"("username");
CREATE UNIQUE INDEX IF NOT EXISTS "User_googleId_key" ON "User"("googleId");

-- 4. Tạo bảng lưu mã OTP khôi phục mật khẩu (lưu hash, có hạn và giới hạn lần thử)
CREATE TABLE IF NOT EXISTS "PasswordResetOtp" (
  "id" SERIAL NOT NULL,
  "userId" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "otpHash" TEXT NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "usedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "PasswordResetOtp_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "PasswordResetOtp_userId_createdAt_idx" ON "PasswordResetOtp"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "PasswordResetOtp_email_createdAt_idx" ON "PasswordResetOtp"("email", "createdAt");

ALTER TABLE "PasswordResetOtp"
  ADD CONSTRAINT "PasswordResetOtp_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("userId")
  ON DELETE CASCADE ON UPDATE CASCADE;
