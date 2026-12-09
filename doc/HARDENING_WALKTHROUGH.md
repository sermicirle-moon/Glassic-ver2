# Báo Cáo Triển Khai & Kiểm Chứng Hardening Docker & Kubernetes — Glassic-ver2

Tài liệu này tổng kết toàn bộ thay đổi bảo mật đã thực hiện theo kế hoạch tại [HARDENING_PLAN.md](./HARDENING_PLAN.md) cùng kết quả kiểm chứng thực tế trên cluster Kubernetes đang chạy.

---

## 1. Tổ chức tài liệu (`doc/`)
Toàn bộ tài liệu dự án được gom về thư mục [doc/](./):
- [DEVELOPMENT_GUIDE.md](./DEVELOPMENT_GUIDE.md)
- [SETUP_GUIDE.md](./SETUP_GUIDE.md)
- [Doc.md](./Doc.md)
- [HARDENING_PLAN.md](./HARDENING_PLAN.md)
- [HARDENING_WALKTHROUGH.md](./HARDENING_WALKTHROUGH.md)

---

## 2. Các thay đổi Hardening đã triển khai

### 2.1. Docker Hardening
- **[server/.dockerignore](../server/.dockerignore)**, **[client/.dockerignore](../client/.dockerignore)** & **[.gitignore](../.gitignore)**: Chặn tuyệt đối `.env`, `.env.*`, `.git`, `*.log`, `*.md`, `Dockerfile*`, `dist`, `.next`, `*.key`, `*.crt`, `*-secret.yaml` để khắc phục hoàn toàn lỗ hổng rò rỉ `server/.env` vào Docker image.
- **[server/Dockerfile](../server/Dockerfile)**, **[server/tsconfig.json](../server/tsconfig.json)**, **[server/package.json](../server/package.json)**:
  - Ghim base image `node:22-alpine`, dùng `npm ci` + `npm cache clean --force`.
  - Multi-stage build (`deps` -> `builder` -> `production`): biên dịch TypeScript ra `dist/` (không đóng gói `src/` hay sourcemap), chạy bằng `USER node` (`UID 1000`), tích hợp `HEALTHCHECK` dùng `fetch()` built-in, chạy `CMD ["node", "dist/index.js"]`.
- **[client/Dockerfile](../client/Dockerfile)**, **[client/next.config.mjs](../client/next.config.mjs)**, **[client/package.json](../client/package.json)**:
  - Bật `output: 'standalone'`, `poweredByHeader: false`, bộ HTTP Security Headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`).
  - Multi-stage build chạy `node server.js` với `USER node` (`UID 1000`), `NEXT_TELEMETRY_DISABLED=1`, và `HEALTHCHECK`.

### 2.2. Runtime & Application Hardening
- **[server/src/index.ts](../server/src/index.ts)**:
  - `app.disable('x-powered-by')` và giới hạn `express.json({ limit: '1mb' })`.
  - Bổ sung middleware gắn Security Headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cache-Control: no-store`).
  - Siết `cookieSession`: `httpOnly: true`, `sameSite: 'lax'`, `secure: process.env.COOKIE_SECURE === 'true'`.
  - Thêm health probes `GET /api/users/healthz` (liveness) & `GET /api/users/readyz` (readiness kiểm tra PostgreSQL `SELECT 1`) + Graceful Shutdown (`SIGTERM`/`SIGINT`).
- **[client/src/api/build-client.js](../client/src/api/build-client.js)**:
  - SSR gọi nội bộ trực tiếp tới `process.env.INTERNAL_API_URL || 'http://server-srv:3000'` và chỉ chuyển tiếp header `cookie` (tương thích hoàn toàn với `ssl-redirect: "true"` và tránh header spoofing).

### 2.3. Kubernetes & Skaffold Hardening (Namespace `default`)
- **[infra/k8s/service-accounts.yaml](../infra/k8s/service-accounts.yaml)**: Tạo `glassic-server-sa` và `glassic-client-sa` với `automountServiceAccountToken: false`.
- **[infra/k8s/network-policies.yaml](../infra/k8s/network-policies.yaml)**: Thiết lập `glassic-default-deny`, `glassic-server-netpol`, `glassic-client-netpol` cô lập theo nhãn `app.kubernetes.io/part-of: glassic` (không ảnh hưởng các workload khác trong namespace `default`).
- **[infra/k8s/server-depl.yaml](../infra/k8s/server-depl.yaml)** & **[infra/k8s/client-depl.yaml](../infra/k8s/client-depl.yaml)**:
  - Áp dụng đầy đủ `securityContext` chuẩn Pod Security Standard `restricted` cho cả Pod, `initContainer` và Containers (`runAsNonRoot: true`, `runAsUser: 1000`, `allowPrivilegeEscalation: false`, `readOnlyRootFilesystem: true`, `capabilities.drop: ["ALL"]`, `seccompProfile.type: RuntimeDefault`).
  - Mount `emptyDir` có `sizeLimit` cho `/tmp` (`64Mi`) và `/app/.next/cache` (`128Mi`).
  - `initContainer: run-migration` chạy offline `./node_modules/.bin/prisma migrate deploy` (không tải package từ npm lúc runtime).
  - Bổ sung `resources.requests/limits` (CPU, RAM, ephemeral-storage) và `startupProbe` / `livenessProbe` / `readinessProbe`.
- **[infra/k8s/ingress-srv.yaml](../infra/k8s/ingress-srv.yaml)**: Bật `ssl-redirect`, `force-ssl-redirect`, `proxy-body-size: 2m`, rate limiting (`limit-rps: 25`, `limit-burst-multiplier: 3`, `limit-connections: 25`) và proxy timeouts.
- **[skaffold.yaml](../skaffold.yaml)**: Tự động build target `production` và triển khai đầy đủ 5 manifest theo đúng thứ tự khi chạy `skaffold dev` / `skaffold run`.

---

## 3. Kết quả kiểm chứng thực tế (Verification Results)

| Hạng mục kiểm chứng | Lệnh / Đối tượng kiểm tra | Kết quả thực tế |
| :--- | :--- | :--- |
| Biên dịch TypeScript Backend | `cd server; npm run build` | **PASS** (0 lỗi, xuất `dist/` sạch) |
| Build Multi-stage Docker Images | `docker build --target production` (server & client) | **PASS** (`server`: 51s, `client` standalone: 42s) |
| Triển khai tự động qua Skaffold | `skaffold run --status-check=true` | **PASS** (cả `server-depl` & `client-depl` `1/1 Running`, `0 Restarts`) |
| Offline Prisma Migration | `kubectl logs deploy/server-depl -c run-migration` | **PASS** (`4 migrations found`, `No pending migrations to apply`) |
| Non-root User & Drop Capabilities | `kubectl exec ... -- id; grep CapEff /proc/1/status` | **PASS** (`uid=1000(node)`, `CapEff: 0000000000000000` trên cả 2 pod) |
| Read-only Root Filesystem | `kubectl exec ... -- touch /app/hack.txt` | **PASS** (`Read-only file system` trên cả 2 pod) |
| Tắt Mount SA Token & Chặn `.env` | `ls /var/run/secrets/kubernetes.io`, `test ! -f /app/.env` | **PASS** (Không tồn tại token & không có `.env` trên cả 2 pod) |
| HTTPS Redirect & Security Headers | `curl -sI http://glassic.dev`, `curl -skI https://glassic.dev` | **PASS** (`308 -> https://glassic.dev`, đủ 5 security headers, ẩn `X-Powered-By`) |
| Health & Readiness Probes | `GET /api/users/healthz`, `GET /api/users/readyz` | **PASS** (`200 {"status":"ok"}`, `200 {"status":"ready"}`) |
| Secure Cookie Flags | `POST https://glassic.dev/api/users/signout` | **PASS** (`samesite=lax; secure; httponly`) |
| SSR nội bộ & Static Assets | `client-depl -> http://server-srv:3000`, `/_next/static/chunks/*`, `/`, `/auth/signin`, `/auth/signup` | **PASS** (Tất cả trả về `200 OK`) |
