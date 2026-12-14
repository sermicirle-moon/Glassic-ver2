# Hướng Dẫn Triển Khai Glassic-ver2 Lên Azure VM (K3s + Cloudflare)

Tên miền production: **`https://glassic.software`**

---

## 1. Cấu hình Cloudflare
1. Đổi Nameserver ở Name.com chỉ còn 2 Nameserver của Cloudflare.
2. Tại **Cloudflare → DNS → Records**, đảm bảo có 2 bản ghi `A` trỏ về Public IP của Azure VM (`Proxied` — đám mây cam):
   - `@` (`glassic.software`) → `<PUBLIC_IP>`
   - `www` (`www.glassic.software`) → `<PUBLIC_IP>`
3. Tại **Cloudflare → SSL/TLS → Overview**:
   - Bấm **Configure** → chọn **Custom SSL/TLS** → chọn **`Full`** (hoặc `Full (strict)` nếu gắn Cloudflare Origin Certificate).
   - Tại **SSL/TLS → Edge Certificates**: bật **Always Use HTTPS**.

---

## 2. Cài đặt hạ tầng trên Azure VM (Chỉ chạy 1 lần đầu)

SSH từ máy Windows vào VM:
```powershell
icacls "$env:USERPROFILE\.ssh\glassic-k8s-key2.pem" /inheritance:r /grant:r "$($env:USERNAME):(R)"
ssh -i "$env:USERPROFILE\.ssh\glassic-k8s-key2.pem" xenlulozo@<PUBLIC_IP>
```

Trên VM Ubuntu, chạy lần lượt:
```bash
# 1. Cập nhật gói & tạo 2GB Swap
sudo apt-get update && sudo apt-get install -y ca-certificates curl git
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# 2. Cài Docker
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER

# 3. Cài K3s (tắt Traefik để dùng Nginx Ingress)
curl -sfL https://get.k3s.io | INSTALL_K3S_EXEC="--disable=traefik" sh -
mkdir -p ~/.kube
sudo cp /etc/rancher/k3s/k3s.yaml ~/.kube/config
sudo chown $(id -u):$(id -g) ~/.kube/config
chmod 600 ~/.kube/config

# 4. Cài Nginx Ingress Controller
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/controller-v1.12.1/deploy/static/provider/cloud/deploy.yaml

# Áp dụng nhóm docker cho phiên SSH hiện tại (hoặc thoát ra SSH lại)
newgrp docker
```

Kiểm tra cluster sẵn sàng:
```bash
kubectl get nodes
kubectl get pods -n ingress-nginx
```

---

## 3. Tạo Kubernetes Secrets (Chỉ chạy 1 lần đầu trên VM)

Tự sinh mật khẩu mạnh ngẫu nhiên và tạo 4 Secret cần thiết:
```bash
PG_PASS=$(openssl rand -hex 20)
JWT_SECRET=$(openssl rand -hex 32)
SETUP_KEY=$(openssl rand -hex 12)

kubectl create secret generic postgres-secret \
  --from-literal=POSTGRES_USER=glassic_user \
  --from-literal=POSTGRES_PASSWORD="$PG_PASS"

kubectl create secret generic db-secret \
  --from-literal=DATABASE_URL="postgresql://glassic_user:${PG_PASS}@postgres-srv:5432/glassic_db?schema=public"

kubectl create secret generic jwt-secret \
  --from-literal=JWT_KEY="$JWT_SECRET"

kubectl create secret generic setup-secret \
  --from-literal=ADMIN_SETUP_KEY="$SETUP_KEY"

echo "========================================="
echo "LƯU LẠI MÃ KHỞI TẠO SUPER ADMIN (dùng 1 lần lúc tạo tài khoản đầu tiên):"
echo "ADMIN_SETUP_KEY = $SETUP_KEY"
echo "========================================="
```

---

## 4. Clone repo & Deploy lần đầu (và các lần cập nhật sau)

```bash
git clone https://github.com/sermicirle-moon/Glassic-ver2.git
cd Glassic-ver2
chmod +x scripts/deploy-k3s.sh
./scripts/deploy-k3s.sh
```

Mỗi khi nhóm đẩy code mới lên GitHub, chỉ cần SSH vào VM và chạy 2 dòng:
```bash
cd ~/Glassic-ver2
git pull origin main && ./scripts/deploy-k3s.sh
```

---

## 5. Khởi tạo tài khoản `SUPER_ADMIN` đầu tiên
1. Mở trình duyệt vào `https://glassic.software`.
2. Bấm **Khởi Tạo Super Admin** (hoặc vào `https://glassic.software/auth/signup`).
3. Nhập tên đăng nhập, email, mật khẩu (hoặc bấm **Đăng ký Super Admin bằng Google**) cùng **`ADMIN_SETUP_KEY`** (nếu có cấu hình ở Bước 3).
4. Ngay sau khi tạo xong, cổng `/auth/signup` tự động khóa vĩnh viễn (`403 Forbidden`) và toàn bộ hệ thống sẵn sàng sử dụng.

---

## 6. Cấu hình Google OAuth 2.0 & Email OTP (Resend)

### 6.1. Google Cloud Console (Đăng nhập / Khởi tạo bằng Google)
1. Truy cập `https://console.cloud.google.com` → tạo project mới (VD: `Glassic`).
2. Vào **Google Auth Platform → Overview / Audience**:
   - Chọn **External**, điền tên ứng dụng `Glassic` và email hỗ trợ.
   - Bấm **Publish App** để chuyển sang trạng thái **In production** (vì chỉ dùng scope cơ bản `openid email profile` nên không cần chờ Google xét duyệt).
3. Vào **Google Auth Platform → Clients → Create Client**:
   - Application type: **Web application**
   - Authorized redirect URIs:
     - `https://glassic.software/api/users/auth/google/callback`
     - `https://glassic.dev/api/users/auth/google/callback` *(nếu muốn test cả local)*
4. Lưu lại **Client ID** và **Client Secret**.

### 6.2. Resend + Cloudflare DNS (Gửi mã OTP quên mật khẩu từ `noreply@glassic.software`)
1. Đăng ký tài khoản miễn phí tại `https://resend.com` (3.000 email/tháng).
2. Vào **Domains → Add Domain** → nhập `glassic.software` (Region: `ap-northeast-1` / Tokyo gần Việt Nam).
3. Mở **Cloudflare → DNS → Records** của `glassic.software` và thêm đúng các bản ghi DNS mà Resend cung cấp (DKIM, SPF — **bắt buộc để chế độ `DNS only`**, đám mây xám).
4. Quay lại Resend bấm **Verify DNS Records** cho tới khi trạng thái chuyển thành **Verified**.
5. Vào **API Keys → Create API Key** (quyền *Sending access*) và copy mã `re_...`.

### 6.3. Nạp `auth-secret` vào K3s trên Azure VM
SSH vào Azure VM và chạy 1 lệnh sau (thay các giá trị thật của bạn):
```bash
kubectl create secret generic auth-secret \
  --from-literal=GOOGLE_CLIENT_ID="<GOOGLE_CLIENT_ID>" \
  --from-literal=GOOGLE_CLIENT_SECRET="<GOOGLE_CLIENT_SECRET>" \
  --from-literal=RESEND_API_KEY="<RESEND_API_KEY>" \
  --from-literal=MAIL_FROM="Glassic <noreply@glassic.software>" \
  --dry-run=client -o yaml | kubectl apply -f -

kubectl rollout restart deployment/server-depl
```
*(Lưu ý: dùng `--dry-run=client -o yaml | kubectl apply -f -` giúp cập nhật lại secret an toàn bất kỳ lúc nào mà không bị lỗi `already exists`.)*
