# Kế Hoạch Khóa Đăng Ký Công Khai & Phân Cấp Quản Trị (`SUPER_ADMIN` / `ADMIN`)

## 1. Mục tiêu

Khắc phục lỗ hổng mở công khai `POST /api/users/signup` cấp quyền Admin và xây dựng hệ thống phân cấp quản trị 2 tầng **`SUPER_ADMIN` / `ADMIN`** cho **Glassic-ver2** trước khi triển khai production:

1. **Khóa đăng ký Admin công khai (*First-time Bootstrap*):** `POST /api/users/signup` chỉ hoạt động duy nhất 1 lần khi CSDL chưa có bất kỳ tài khoản quản trị nào (và tạo ra `SUPER_ADMIN`). Ngay khi đã có `≥ 1` tài khoản quản trị, cổng đăng ký công khai tự động khóa vĩnh viễn (`403`) và ẩn khỏi giao diện.
2. **Phân cấp 2 tầng quản trị:**
   - **`SUPER_ADMIN`**: Toàn quyền quản lý nghiệp vụ (Lớp học, Giáo viên, Học sinh, Lịch học) và độc quyền quản lý tài khoản `ADMIN` phụ (xem, tạo mới, đặt lại mật khẩu, xóa).
   - **`ADMIN`**: Toàn quyền quản lý nghiệp vụ, không có quyền truy cập hay tác động tới `SUPER_ADMIN` hoặc các `ADMIN` khác.
3. **Chuẩn bị sẵn cho Email / Google Login:** Bổ sung trường `email String? @unique` (tùy chọn) vào bảng `User` và chuẩn hóa `process.env.PORT` ở Backend.

### Luồng phân quyền & khởi tạo mục tiêu

```mermaid
flowchart TD
    Guest["Người dùng chưa đăng nhập"] --> CheckSetup["GET /api/users/setup-status"]
    CheckSetup -->|"0 Admin trong DB"| Bootstrap["Mở /auth/signup (1 lần duy nhất)"]
    Bootstrap -->|"POST /api/users/signup"| SuperAdmin["Tạo tài khoản SUPER_ADMIN đầu tiên"]
    CheckSetup -->|"Đã có >= 1 Admin"| Locked["Khóa /auth/signup (403) & Ẩn nút Đăng ký"]
    Locked --> Signin["Chỉ hiển thị Đăng nhập (/auth/signin)"]
    Signin -->|"Chọn vai trò Quản trị viên"| AuthCheck["POST /api/users/signin"]
    AuthCheck -->|"role = SUPER_ADMIN"| SuperDash["AdminDashboard + Tab Quản trị viên"]
    AuthCheck -->|"role = ADMIN"| AdminDash["AdminDashboard (Ẩn tab Quản trị viên)"]
    SuperDash -->|"requireSuperAdmin"| AdminAPI["/api/users/admins (Xem / Tạo ADMIN / Reset MK / Xóa)"]
```

---

## 2. Các điểm cần lưu ý

1. **Tài khoản `ADMIN` hiện có trong DB:** Trong migration thêm `SUPER_ADMIN`, tự động nâng tài khoản `ADMIN` được tạo muộn nhất (`ORDER BY "createdAt" DESC, "id" DESC LIMIT 1`) lên thành `SUPER_ADMIN` để khớp đúng tài khoản gần nhất đang sử dụng.
2. **Mã bảo vệ khởi tạo lần đầu (`ADMIN_SETUP_KEY` — tùy chọn):** Nếu môi trường production cấu hình biến `ADMIN_SETUP_KEY`, lần khởi tạo `SUPER_ADMIN` đầu tiên tại `/auth/signup` sẽ bắt buộc nhập đúng mã này (so sánh bằng `crypto.timingSafeEqual`).
3. **Màn hình đăng nhập (`/auth/signin`):** Giữ nguyên 3 lựa chọn công khai (`Học sinh`, `Giáo viên`, `Quản trị viên`), không để lộ role nội bộ `SUPER_ADMIN`; Backend cho phép chọn `Quản trị viên` đăng nhập được cả `ADMIN` và `SUPER_ADMIN` với đúng `role` thật trong JWT.

---

## 3. Danh sách thay đổi dự kiến

### 3.1. Database ([server/prisma/schema.prisma](../server/prisma/schema.prisma))
- Thêm `SUPER_ADMIN` vào `enum Role`.
- Thêm `email String? @unique` vào model `User`.
- Migration kèm câu SQL nâng tài khoản `ADMIN` tạo muộn nhất hiện có (`ORDER BY "createdAt" DESC, "id" DESC LIMIT 1`) lên `SUPER_ADMIN`.

### 3.2. Backend — Middleware & Auth
- **[NEW] `server/src/middlewares/require-super-admin.ts`**: Export `isAdminRole`, `isSuperAdminRole`, và middleware `requireSuperAdmin`.
- **[MODIFY] `server/src/middlewares/require-admin.ts`**: Chấp nhận cả `ADMIN` và `SUPER_ADMIN`.
- **[MODIFY] `server/src/routes/class-management/get-class-students.ts`**: Cập nhật kiểm tra quyền sang `isAdminRole(role)`.
- **[MODIFY] `server/src/routes/auth/signin.ts`**: Khi chọn vai trò `ADMIN`, chấp nhận cả `ADMIN` và `SUPER_ADMIN`.
- **[MODIFY] `server/src/routes/auth/signup.ts`**:
  - Thêm `GET /api/users/setup-status` trả `{ requiresSetup, requiresSetupKey }`.
  - Siết `POST /api/users/signup`: chặn khi đã có quản trị viên, kiểm tra `ADMIN_SETUP_KEY` (nếu cấu hình), tạo tài khoản đầu tiên với `role: SUPER_ADMIN`.
- **[MODIFY] `server/src/index.ts`**: Mount `adminManagementRouter` và dùng `const PORT = Number(process.env.PORT) || 3000;`.

### 3.3. Backend — Module Quản lý Quản trị viên (`server/src/routes/admin-management/`)
Tất cả gắn `requireSuperAdmin`:
- `get-admins.ts` (`GET /api/users/admins`)
- `create-admin.ts` (`POST /api/users/admins` — ép cứng `role: Role.ADMIN`)
- `reset-admin-password.ts` (`PUT /api/users/admins/:userId/reset-password` — chỉ cho `ADMIN` phụ)
- `delete-admin.ts` (`DELETE /api/users/admins/:userId` — chặn tự xóa chính mình & chặn xóa `SUPER_ADMIN`)
- `index.ts`

### 3.4. Frontend
- **[NEW] `client/src/utils/roles.js`**: Helper `isAdminRole`, `isSuperAdmin`.
- **[MODIFY] Đồng bộ `isAdminRole`**: `Header.js` (ẩn nút Đăng ký Admin), `pages/index.js` (ẩn nút Đăng ký Admin khi đã khởi tạo), `create-student.js`, `admin/teachers/new.js`, `admin/teachers/[teacherId]/index.js`, `admin/teachers/[teacherId]/edit.js`.
- **[MODIFY] `client/src/pages/auth/signup.js`**: Kiểm tra `/api/users/setup-status`; hiển thị trạng thái đã khóa nếu `requiresSetup === false`, chỉ hiển thị form khởi tạo `SUPER_ADMIN` khi `requiresSetup === true`.
- **[MODIFY] `AdminSidebar.js` & `AdminDashboard.js`**: Hiển thị tab **Quản trị viên** duy nhất cho `SUPER_ADMIN`.
- **[NEW] `client/src/components/admin/AdminManagementView.js`**: Danh sách quản trị viên, đặt lại mật khẩu và xóa `ADMIN` phụ.
- **[NEW] `client/src/pages/admin/admins/new.js`**: Trang độc lập tạo `ADMIN` mới cho `SUPER_ADMIN`.

---

## 4. Kế hoạch kiểm chứng

1. Chạy `npx prisma migrate dev --name add_super_admin_role_and_user_email` và `npm run build` ở `server/`.
2. Triển khai qua `skaffold run --status-check=true`.
3. Kiểm chứng API:
   - `GET /api/users/setup-status` trả `requiresSetup: false`.
   - `POST /api/users/signup` bị chặn khi đã có Admin.
   - `ADMIN` thường gọi `/api/users/admins` bị chặn nhưng vẫn dùng bình thường các API lớp/GV/HS/lịch.
   - `SUPER_ADMIN` tạo, reset mật khẩu và xóa được `ADMIN` phụ; không tự xóa được chính mình.
4. Kiểm chứng UI: ẩn hoàn toàn nút Đăng ký Admin công khai, `/auth/signup` báo đã khóa, tab **Quản trị viên** chỉ hiện với `SUPER_ADMIN`.
