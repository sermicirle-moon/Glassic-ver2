#!/usr/bin/env bash
set -euo pipefail

# Script triển khai Glassic-ver2 lên K3s (Azure VM)
# Tích hợp tự động dọn image cũ & giới hạn BuildKit cache để không tràn ổ 30 GB
# Cách dùng:
#   chmod +x scripts/deploy-k3s.sh
#   ./scripts/deploy-k3s.sh

TAG="$(git rev-parse --short HEAD)-$(date +%Y%m%d%H%M%S)"
SERVER_IMAGE="docker.io/xenlulozo/glassic-server:${TAG}"
CLIENT_IMAGE="docker.io/xenlulozo/glassic-client-v2:${TAG}"

echo "==> [1/6] Kiểm tra các Kubernetes Secret bắt buộc..."
for s in postgres-secret db-secret jwt-secret; do
  if ! kubectl get secret "$s" >/dev/null 2>&1; then
    echo "LỖI: Thiếu Kubernetes Secret '$s'. Xem hướng dẫn tạo secret tại doc/DEPLOY_AZURE_K3S.md"
    exit 1
  fi
done

echo "==> [2/6] Build Docker images bản hardened (tag: ${TAG})..."
docker build --target production -t "${SERVER_IMAGE}" ./server
docker build --target production -t "${CLIENT_IMAGE}" ./client

echo "==> [3/6] Nạp images vào containerd của K3s..."
docker save "${SERVER_IMAGE}" | sudo k3s ctr images import -
docker save "${CLIENT_IMAGE}" | sudo k3s ctr images import -

echo "==> [4/6] Áp dụng manifest production (infra/k8s-prod/)..."
kubectl apply -f infra/k8s-prod/00-service-accounts.yaml
kubectl apply -f infra/k8s-prod/01-postgres.yaml
kubectl rollout status deployment/postgres-depl --timeout=120s

kubectl apply -f infra/k8s-prod/02-network-policies.yaml
kubectl apply -f infra/k8s-prod/03-server-depl.yaml
kubectl apply -f infra/k8s-prod/04-client-depl.yaml
kubectl apply -f infra/k8s-prod/05-ingress-srv.yaml

echo "==> [5/6] Cập nhật image tag mới và chờ Pod ổn định..."
kubectl set image deployment/server-depl \
  run-migration="${SERVER_IMAGE}" \
  server="${SERVER_IMAGE}"
kubectl set image deployment/client-depl \
  client="${CLIENT_IMAGE}"

kubectl rollout status deployment/server-depl --timeout=180s
kubectl rollout status deployment/client-depl --timeout=180s

echo "==> [6/6] Dọn image thừa trên Docker & K3s containerd để chống phình ổ đĩa..."
# 1. Xóa bản sao image trong Docker Engine (K3s đã giữ bản chính trong containerd)
docker rmi -f "${SERVER_IMAGE}" "${CLIENT_IMAGE}" >/dev/null 2>&1 || true

# 2. Xóa các image Glassic tag cũ còn sót lại trong Docker Engine
OLD_DOCKER_IMAGES=$(docker images --format '{{.Repository}}:{{.Tag}}' | grep -E '^(docker\.io/)?xenlulozo/glassic-' || true)
if [ -n "${OLD_DOCKER_IMAGES}" ]; then
  echo "${OLD_DOCKER_IMAGES}" | xargs -r docker rmi -f >/dev/null 2>&1 || true
fi

# 3. Xóa dangling images & giới hạn Docker BuildKit cache tối đa 1 GB (vẫn giữ cache layer nóng cho lần build sau)
docker image prune -f >/dev/null 2>&1 || true
docker builder prune -f --keep-storage=1GB >/dev/null 2>&1 || true

# 4. Dọn các image cũ không còn Pod nào sử dụng bên trong K3s containerd (an toàn tuyệt đối với Pod đang chạy)
sudo k3s crictl rmi --prune >/dev/null 2>&1 || true

echo ""
echo "DEPLOY THÀNH CÔNG! Trạng thái cluster:"
kubectl get pods,svc,ingress,netpol
echo ""
echo "Dung lượng ổ đĩa còn trống trên VM:"
df -h /
