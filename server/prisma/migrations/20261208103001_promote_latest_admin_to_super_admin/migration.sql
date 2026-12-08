-- Nâng tài khoản ADMIN được tạo muộn nhất (mới nhất) lên SUPER_ADMIN nếu chưa có SUPER_ADMIN nào
UPDATE "User"
SET "role" = 'SUPER_ADMIN'
WHERE "id" = (
  SELECT "id"
  FROM "User"
  WHERE "role" = 'ADMIN'
  ORDER BY "createdAt" DESC, "id" DESC
  LIMIT 1
)
AND NOT EXISTS (
  SELECT 1 FROM "User" WHERE "role" = 'SUPER_ADMIN'
);
