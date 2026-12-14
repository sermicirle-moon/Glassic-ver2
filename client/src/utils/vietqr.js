export const VIET_BANKS = [
  { code: 'MB', name: 'MB Bank (Quân Đội)' },
  { code: 'VCB', name: 'Vietcombank' },
  { code: 'TCB', name: 'Techcombank' },
  { code: 'ACB', name: 'ACB (Á Châu)' },
  { code: 'BIDV', name: 'BIDV' },
  { code: 'ICB', name: 'VietinBank' },
  { code: 'VPB', name: 'VPBank' },
  { code: 'TPB', name: 'TPBank' },
  { code: 'STB', name: 'Sacombank' },
  { code: 'VIB', name: 'VIB' },
  { code: 'SHB', name: 'SHB' },
  { code: 'OCB', name: 'OCB' },
  { code: 'MSB', name: 'MSB' },
  { code: 'HDB', name: 'HDBank' },
  { code: 'AGRIBANK', name: 'Agribank' },
];

export const getBankLabel = (code) => {
  const found = VIET_BANKS.find((b) => b.code === String(code || '').toUpperCase());
  return found ? `${found.code} - ${found.name}` : code || 'Ngân hàng';
};

export const buildVietQrUrl = ({
  bankCode,
  bankAccountNo,
  bankAccountName,
  amount,
  transferContent,
  template = 'compact2',
}) => {
  if (!bankCode || !bankAccountNo) return '';
  const bank = encodeURIComponent(String(bankCode).trim().toUpperCase());
  const acc = encodeURIComponent(String(bankAccountNo).trim().replace(/\s+/g, ''));
  const params = new URLSearchParams();
  if (amount && Number(amount) > 0) {
    params.set('amount', String(Math.round(Number(amount))));
  }
  if (transferContent) {
    params.set('addInfo', String(transferContent).trim());
  }
  if (bankAccountName) {
    params.set('accountName', String(bankAccountName).trim());
  }
  return `https://img.vietqr.io/image/${bank}-${acc}-${template}.png?${params.toString()}`;
};

export const formatVnd = (amount) => {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(Number(amount) || 0);
};

export const INVOICE_STATUS_META = {
  UNPAID: { label: 'Chưa thanh toán', cls: 'text-bg-danger' },
  PENDING_CONFIRMATION: { label: 'Chờ xác nhận', cls: 'text-bg-warning' },
  PAID: { label: 'Đã thanh toán', cls: 'text-bg-success' },
  CANCELLED: { label: 'Đã hủy', cls: 'text-bg-secondary' },
};
