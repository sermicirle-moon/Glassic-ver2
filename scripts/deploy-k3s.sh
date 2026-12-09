#!/usr/bin/env bash
set -euo pipefail

# Script triển khai Glassic-ver2 lên K3s (Azure VM)
# Cách dùng:
#   chmod +x scripts/deploy-k3s.sh
#   ./scripts/deploy-k3s.sh

TAG="$(git rev-parse --short HEAD)-$(date +%Y%m%d%H%M%S)"
SERVER_IMAGE="docker.io/xenlulozo/glassic-server:${TAG}"
CLIENT_IMAGE="docker.io/xenlulozo/glassic-client-v2:${TAG}"

echo "==> [1/5] Kiểm tra các Kubernetes Secret bắt buộc..."
for s in postgres-secret db-secret jwt-secret; do
  if ! kubectl get secret "$s" >/dev/null 2>&1; then
    echo "LỖI: Thiếu Kubernetes Secret '$s'. Xem hướng dẫn tạo secret tại doc/DEPLOY_AZURE_K3S.md"
    exit 1
  fi
done

echo "==> [2/5] Build Docker images bản hardened (tag: ${TAG})..."
docker build --target production -t "${SERVER_IMAGE}" ./server
docker build --target production -t "${CLIENT_IMAGE}" ./client

echo "==> [3/5] Nạp images vào containerd của K3s..."
docker save "${SERVER_IMAGE}" | sudo k3s ctr images import -
docker save "${CLIENT_IMAGE}" | sudo k3s ctr images import -

echo "==> [4/5] Áp dụng manifest production (infra/k8s-prod/)..."
kubectl apply -f infra/k8s-prod/00-service-accounts.yaml
kubectl apply -f infra/k8s-prod/01-postgres.yaml
kubectl rollout status deployment/postgres-depl --timeout=120s

kubectl apply -f infra/k8s-prod/02-network-policies.yaml
kubectl apply -f infra/k8s-prod/03-server-depl.yaml
kubectl apply -f infra/k8s-prod/04-client-depl.yaml
kubectl apply -f infra/k8s-prod/05-ingress-srv.yaml

echo "==> [5/5] Cập nhật image tag mới và chờ Pod ổn định..."
kubectl set image deployment/server-depl \
  run-migration="${SERVER_IMAGE}" \
  server="${SERVER_IMAGE}"
kubectl set image deployment/client-depl \
  client="${CLIENT_IMAGE}"

kubectl rollout status deployment/server-depl --timeout=180s
kubectl rollout status deployment/client-depl --timeout=180s

echo "==> Dọn image Docker cũ để tiết kiệm ổ đĩa..."
docker image prune -f >/dev/null 2>&1 || true

echo ""
echo "DEPLOY THÀNH CÔNG! Trạng thái cluster:"
kubectl get pods,svc,ingress,netpol
