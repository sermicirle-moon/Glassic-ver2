# Kế Hoạch Triển Khai: Đăng Nhập Theo Username/Email, Google Auth & Quên Mật Khẩu Email OTP (Resend)

## 1. Mục Tiêu & Định Hướng Thiết Kế

Đơn giản hóa hoàn toàn trải nghiệm xác thực của **Glassic-ver2** theo chuẩn ứng dụng hiện đại, tách bạch rõ ràng **khóa kỹ thuật nội bộ của DB** với **thông tin đăng nhập của con người**:

1. **Ẩn hoàn toàn `userId` khó nhớ khỏi người dùng:**
   - Cột `User.userId` giữ lại dưới nền DB làm khóa kỹ thuật để liên kết `Teacher`, `Student` và JWT (`@xen-tickets/common`) — **không đập vỡ dữ liệu cũ**, nhưng **ẩn hoàn toàn** khỏi màn hình đăng nhập và các form tạo tài khoản.
   - **`username` (`@unique`, không chứa `@` hoặc khoảng trắng)** trở thành **Tên đăng nhập chính**.
   - **`email` (`@unique`)** được đồng bộ 100% cho mọi vai trò (`SUPER_ADMIN`, `ADMIN`, `TEACHER`, `STUDENT`) để dùng cho **Google Auth**, **Quên mật khẩu OTP**, và có thể dùng thay `username` lúc đăng nhập.
2. **Màn hình Đăng nhập (`/auth/signin`) tối giản:**
   - Chỉ còn **1 ô Tên đăng nhập (hoặc Email)** + **Mật khẩu** + nút **"Đăng nhập bằng Google"** + link **"Quên mật khẩu?"**.
   - **Bỏ dropdown chọn vai trò** — hệ thống tự nhận diện đúng Dashboard (`SUPER_ADMIN` / `ADMIN` / `TEACHER` / `STUDENT`).
   - *(Vẫn tương thích ngầm nếu giáo viên/học sinh nhập mã `GV001`/`HS001` hoặc `userId` cũ.)*
3. **Khởi tạo Super Admin (`/auth/signup`) & Cấp tài khoản bằng Google Auth:**
   - **Super Admin (lần đầu khi DB chưa có admin):** Hỗ trợ **2 cách song song**:
     - Điền `Tên đăng nhập` + `Email` + `Mật khẩu`, **HOẶC**
     - Bấm thẳng nút **"Đăng ký bằng Google"** (có bảo vệ `ADMIN_SETUP_KEY` qua `POST`, không lộ key lên URL, tự tạo `SUPER_ADMIN` và khóa cổng signup ngay lập tức trong transaction).
   - **Admin phụ / Giáo viên / Học sinh (Pre-provisioned):** Khi Admin tạo tài khoản, có thể chọn:
     - **Mật khẩu (+ liên kết Google qua Email):** dùng được cả 2 cách.
     - **Chỉ dùng Google Auth (không cần đặt mật khẩu):** ẩn trường mật khẩu (`User.password = null`), chỉ cần Email Google. Tự động gợi ý `username` từ phần trước `@` của email để Admin đỡ phải gõ nhiều.
   - Người lạ chưa được cấp tài khoản trong hệ thống sẽ bị từ chối khi bấm "Đăng nhập bằng Google".
4. **Quên mật khẩu qua Email OTP (Resend API — `noreply@glassic.software`):**
   - Nhập `Tên đăng nhập` hoặc `Email` → nhận **OTP 6 chữ số** từ `Glassic <noreply@glassic.software>` → xác thực OTP và đặt mật khẩu mới.
   - Có **chống brute-force** (tối đa 5 lần nhập sai / mã, hạn 10 phút) và **chống đốt quota Resend** (cooldown 60 giây + tối đa 5 yêu cầu OTP / giờ / tài khoản).

---

## 2. Kiến Trúc & Luồng Hoạt Động

```mermaid
flowchart TB
    subgraph UI["Frontend (Next.js)"]
        SignUp["/auth/signup (1 lần duy nhất)\nForm: Tên + Email + Mật khẩu\nhoặc nút Đăng ký bằng Google"]
        SignIn["/auth/signin\nTên đăng nhập / Email + Mật khẩu\nhoặc nút Đăng nhập bằng Google"]
        Forgot["/auth/forgot-password\nNhập Tên/Email → OTP 6 số → Đổi MK"]
        CreateForms["Form tạo Admin / GV / HS\nChọn: Mật khẩu | Chỉ Google Auth\n(Ẩn UserID, tự gợi ý username từ email)"]
    end

    subgraph API["Backend (Express + Prisma)"]
        SetupInit["POST /api/users/auth/google/setup-init\nKiểm tra chưa có Admin + setupKey → state + PKCE"]
        GoogleStart["GET /api/users/auth/google\nSinh state + PKCE lưu HttpOnly session"]
        GoogleCB["GET /api/users/auth/google/callback\nNhánh setup: tạo SUPER_ADMIN (trong $transaction)\nNhánh signin: khớp googleId / email → Cấp JWT"]
        SigninAPI["POST /api/users/signin\nChứa '@' → tra email\nKhông '@' → tra username / GV / HS / userId"]
        OtpAPI["POST /api/users/forgot-password\nPOST /api/users/reset-password-otp\nHMAC-SHA256 OTP + Cooldown 60s + Max 5/giờ"]
    end

    subgraph Ext["Dịch vụ bên ngoài (Egress TCP 443)"]
        Google["Google OAuth 2.0\noauth2.googleapis.com\nopenidconnect.googleapis.com"]
        Resend["Resend API\napi.resend.com\nnoreply@glassic.software"]
    end

    DB[("PostgreSQL\nUser + PasswordResetOtp")]

    SignUp --> SetupInit --> Google --> GoogleCB --> DB
    SignIn --> GoogleStart --> Google
    SignIn --> SigninAPI --> DB
    Forgot --> OtpAPI --> Resend
    OtpAPI --> DB
    CreateForms --> DB
```

---

## 3. Các Nguyên Tắc Bảo Mật Chính

1. **Chống đụng độ `username` và `email`:** `username` bắt buộc khớp `/^[a-zA-Z0-9._-]{3,30}$/` (cấm `@` và khoảng trắng). Chuỗi có `@` tra chính xác theo `email`, chuỗi không có `@` tra theo `username` (fallback `teacherId`/`studentId`/`userId`).
2. **OAuth 2.0 Authorization Code + PKCE (`S256`):** Toàn bộ luồng trao đổi token chạy server-to-server, bảo vệ CSRF bằng `state` ngẫu nhiên 32 bytes lưu trong `HttpOnly; SameSite=Lax; Secure` session và so sánh bằng `crypto.timingSafeEqual`.
3. **Bảo vệ khởi tạo Super Admin bằng Google:** Nếu bật `ADMIN_SETUP_KEY`, xác thực qua `POST /api/users/auth/google/setup-init` (body JSON, không đưa lên URL) và khóa race condition bằng `prisma.$transaction` tại callback.
4. **OTP an toàn:** Sinh bằng `crypto.randomInt(100000, 1000000)`, lưu hash `HMAC-SHA256`, hạn 10 phút, tối đa 5 lần nhập sai, cooldown 60 giây, giới hạn 5 yêu cầu/giờ/tài khoản, phản hồi trung tính chống dò tài khoản.
5. **Zero-Trust NetworkPolicy:** Chỉ mở Egress TCP `443` ra Internet công cộng cho Pod `server`, chặn tuyệt đối dải IP nội bộ & Azure Metadata (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `127.0.0.0/8`).

---

## 4. Phạm Vi Thay Đổi

- **Database:** `server/prisma/schema.prisma`, migration `20261211090000_auth_google_otp_unique_username`
- **Services:** `server/src/service/user-service.ts`, `google-oauth.ts`, `mail-service.ts`
- **API Routes:** `auth/signin.ts`, `auth/signup.ts`, `auth/google-auth.ts`, `auth/forgot-password.ts`, `admin-management/*`, `teacher-management/*`, `student-management/*`, `server/src/index.ts`
- **Frontend:** `pages/auth/signin.js`, `pages/auth/signup.js`, `pages/auth/forgot-password.js`, `pages/admin/admins/new.js`, `pages/admin/teachers/new.js`, `pages/admin/create-student.js`, `components/admin/AdminManagementView.js`, `components/admin/StudentManagementView.js`
- **Infrastructure & Docs:** `infra/k8s/network-policies.yaml`, `infra/k8s/server-depl.yaml`, `infra/k8s-prod/02-network-policies.yaml`, `infra/k8s-prod/03-server-depl.yaml`, `doc/DEPLOY_AZURE_K3S.md`
