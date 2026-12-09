# Kế Hoạch Hardening Bảo Mật Docker & Kubernetes — Glassic-ver2

## 1. Mục tiêu & Phạm vi

Tăng cường bảo mật (Hardening) toàn diện cho hạ tầng **Docker** và **Kubernetes** của dự án **Glassic-ver2** mà **không làm gián đoạn trải nghiệm `skaffold dev`** và **giữ nguyên namespace `default`** (tương thích hoàn toàn với `db-secret` và `jwt-secret` đang có sẵn).

### Tổng hợp các vấn đề bảo mật được xử lý

| Mức độ | Tầng | Vấn đề trước khi Hardening | Biện pháp khắc phục |
| :--- | :--- | :--- | :--- |
| **CRITICAL** | Docker | `server/.dockerignore` chỉ bỏ qua `node_modules` -> file `server/.env` (chứa `DATABASE_URL`, `JWT_KEY`) bị đóng gói trực tiếp vào Docker image. | Mở rộng `.dockerignore` cho cả `server` và `client` để chặn tuyệt đối `.env`, `.env.*`, `.git`, `*.log`, `*.md`, `Dockerfile*`. |
| **HIGH** | Docker | Cả `server` và `client` chạy tiến trình bằng quyền `root` (UID 0). | Sử dụng user non-root `node` (`UID 1000`, `GID 1000`) với `COPY --chown=node:node` và `USER node`. |
| **HIGH** | Docker | Dùng tag trôi nổi `FROM node:alpine`, `npm install` không dùng lockfile; `initContainer` chạy `npx prisma` tải package từ Internet lúc khởi động Pod. | Ghim phiên bản LTS (`node:22-alpine`), dùng `npm ci` cùng `package-lock.json`, chuyển sang Multi-stage Build (`production` target), gọi trực tiếp `./node_modules/.bin/prisma migrate deploy` không cần tải từ Internet. |
| **HIGH** | Docker | Container chạy dev server (`tsx watch` và `next dev`), lộ stack trace và ghi đĩa liên tục. | Biên dịch `server` ra `dist/` (`node dist/index.js`) và build `client` với `output: 'standalone'` (`node server.js`). Giữ thêm stage `dev` cho profile `skaffold dev -p dev` khi cần. |
| **HIGH** | K8s | Thiếu `securityContext` trên Pod và Container (bao gồm cả `initContainer`). | Áp dụng đầy đủ chuẩn **Pod Security Standards (`restricted`)**: `runAsNonRoot: true`, `runAsUser: 1000`, `allowPrivilegeEscalation: false`, `readOnlyRootFilesystem: true`, `capabilities.drop: ["ALL"]`, `seccompProfile.type: RuntimeDefault`. Gắn `emptyDir` giới hạn dung lượng cho `/tmp` và `/app/.next/cache`. |
| **HIGH** | K8s | Dùng `default` ServiceAccount tự động mount K8s API token vào Pod. | Tạo ServiceAccount riêng (`glassic-server-sa`, `glassic-client-sa`) và tắt `automountServiceAccountToken: false`. |
| **HIGH** | K8s | Không có `NetworkPolicy` phân tách luồng mạng giữa các Pod. | Thiết lập `NetworkPolicy` gắn nhãn `app.kubernetes.io/part-of: glassic` (không ảnh hưởng các workload khác trong namespace `default`): chặn mặc định các pod Glassic, chỉ mở luồng Ingress -> Client/Server (3000), Client SSR -> Server (3000), Server -> PostgreSQL (5432), và DNS (53). |
| **MEDIUM** | K8s | Thiếu `resources.requests/limits` và Health Probes (`livenessProbe`, `readinessProbe`, `startupProbe`). | Đặt giới hạn CPU/RAM/ephemeral-storage cho mọi container (`run-migration`, `server`, `client`); bổ sung endpoint `/api/users/healthz` và `/api/users/readyz` ở server và cấu hình Probes. |
| **MEDIUM** | Ingress & App | Chưa bật `ssl-redirect`, rate limiting, giới hạn body size; còn lộ `X-Powered-By`; thiếu HTTP Security Headers; SSR gọi vòng qua Ingress HTTP. | Cấu hình Nginx Ingress (`ssl-redirect`, `limit-rps`, `limit-connections`, `proxy-body-size`, timeouts); tắt `X-Powered-By` và gắn Security Headers ở Express & `next.config.mjs`; tối ưu `cookieSession` (`httpOnly`, `sameSite: 'lax'`, `secure`); tối ưu `build-client.js` gọi trực tiếp `http://server-srv:3000` và chỉ forward `cookie`. |

---

## 2. Kiến trúc mạng & bảo mật sau Hardening

```mermaid
flowchart TD
    Browser["Trình duyệt người dùng (HTTPS)"] -->|"SSL Redirect + Rate Limit + Body Limit"| Ingress["Nginx Ingress Controller (ingress-nginx)"]
    Ingress -->|"NetworkPolicy: TCP 3000"| ClientPod["Client Pod (UID 1000, ReadOnly FS, Drop ALL Caps, No SA Token)"]
    Ingress -->|"NetworkPolicy: TCP 3000 (/api/users)"| ServerPod["Server Pod (UID 1000, ReadOnly FS, Drop ALL Caps, No SA Token)"]
    ClientPod -->|"SSR nội bộ (Cookie only) - TCP 3000"| ServerPod
    ServerPod -->|"NetworkPolicy: TCP 5432"| Postgres["PostgreSQL Host (glassic_db)"]
    ClientPod -.->|"NetworkPolicy: UDP/TCP 53"| DNS["CoreDNS (kube-system)"]
    ServerPod -.->|"NetworkPolicy: UDP/TCP 53"| DNS
```

---

## 3. Danh sách thay đổi theo từng lớp

### Lớp 1: Docker Hardening
1. **`server/.dockerignore` & `client/.dockerignore`**: Chặn `.env`, `.env.*`, `.git`, `*.log`, `*.md`, `Dockerfile*`, `doc`, `.next`, `dist`.
2. **`server/tsconfig.json` & `server/package.json`**: Cấu hình `rootDir: "./src"`, `outDir: "./dist"`, bổ sung script `"build": "tsc"`, `"dev": "tsx watch src/index.ts"`, `"start": "node dist/index.js"`.
3. **`server/Dockerfile`**: Multi-stage build (`node:22-alpine`) gồm `deps` -> `builder` -> `production` (và stage `dev` tùy chọn), chạy bằng `USER node`, giữ local `prisma` CLI cho `initContainer` migrate offline, tích hợp `HEALTHCHECK`.
4. **`client/next.config.mjs`, `client/package.json`, `client/Dockerfile`**: Bật `output: 'standalone'`, `poweredByHeader: false`, bộ Security Headers; Multi-stage build chạy `node server.js` bằng `USER node` + `HEALTHCHECK`.

### Lớp 2: Runtime & Application Hardening
1. **`server/src/index.ts`**:
   - `app.disable('x-powered-by')`
   - `express.json({ limit: '1mb' })`
   - Security Headers middleware (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cache-Control: no-store` cho `/api/users`)
   - `cookieSession` siết `httpOnly: true`, `sameSite: 'lax'`, `secure: process.env.COOKIE_SECURE === 'true'`
   - Endpoints `GET /api/users/healthz` & `GET /api/users/readyz`
   - Graceful shutdown (`SIGTERM`, `SIGINT`)
2. **`client/src/api/build-client.js`**:
   - SSR gọi nội bộ `process.env.INTERNAL_API_URL || 'http://server-srv:3000'` và chỉ forward header `cookie` (an toàn hơn và tương thích hoàn hảo với `ssl-redirect: "true"`).

### Lớp 3: Kubernetes Hardening (`infra/k8s/`, giữ nguyên namespace `default`)
1. **`infra/k8s/service-accounts.yaml`**: Tạo `glassic-server-sa` và `glassic-client-sa` với `automountServiceAccountToken: false`.
2. **`infra/k8s/network-policies.yaml`**: Các NetworkPolicy chỉ áp dụng cho Pod có label `app.kubernetes.io/part-of: glassic` (`glassic-default-deny`, `glassic-server-netpol`, `glassic-client-netpol`).
3. **`infra/k8s/server-depl.yaml`**: Hardened Deployment + Service (Pod/Container `securityContext`, `readOnlyRootFilesystem: true`, `emptyDir` `/tmp`, `resources`, probes, `./node_modules/.bin/prisma migrate deploy`, `COOKIE_SECURE: "true"`).
4. **`infra/k8s/client-depl.yaml`**: Hardened Deployment + Service (Pod/Container `securityContext`, `readOnlyRootFilesystem: true`, `emptyDir` `/tmp` & `/app/.next/cache`, `INTERNAL_API_URL`, `resources`, probes).
5. **`infra/k8s/ingress-srv.yaml`**: Bật `ssl-redirect`, `limit-rps`, `limit-connections`, `proxy-body-size`, proxy timeouts.

### Lớp 4: Skaffold & Kiểm chứng
1. **`skaffold.yaml`**:
   - Cấu hình mặc định (`skaffold dev`): Tự động build Docker image bản hardened (`target: production`), triển khai toàn bộ manifest trong `infra/k8s/*` và tự rebuild mượt mà khi thay đổi mã nguồn.
   - Profile `dev` (`skaffold dev -p dev`): Tùy chọn phát triển nhanh nếu cần hot-reload.
2. **`.gitignore`**: Bổ sung chặn `dist/`, `.next/`, `*.key`, `*.crt`, `*-secret.yaml`.

---

## 4. Kế hoạch kiểm chứng (Verification)

1. Build & Compile kiểm tra cú pháp: `cd server; npm run build` và `cd client; npm run build`.
2. Build Docker images (`xenlulozo/glassic-server`, `xenlulozo/glassic-client-v2`) và kiểm tra:
   - Không có file `.env` trong image.
   - User chạy là `uid=1000(node)`.
3. Kiểm tra manifest K8s (`kubectl apply --dry-run=client` và triển khai thực tế lên cluster qua `skaffold` / `kubectl`).
4. Kiểm chứng runtime trên Pod đang chạy:
   - `id` -> `uid=1000(node)`
   - `touch /app/test` -> bị chặn (`Read-only file system`)
   - `grep CapEff /proc/1/status` -> `0000000000000000`
   - `ls /var/run/secrets/kubernetes.io` -> không tồn tại token
   - `GET /api/users/healthz` & `/api/users/readyz` -> `200 OK`
   - Kiểm tra response headers (`X-Frame-Options`, `X-Content-Type-Options`, không có `X-Powered-By`) và kiểm thử luồng hoạt động thực tế của trang web `https://glassic.dev`.
