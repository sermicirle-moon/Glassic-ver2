import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { buildVietQrUrl, formatVnd, getBankLabel, INVOICE_STATUS_META } from '../../utils/vietqr';

const formatDateShort = (dStr) => {
  if (!dStr) return '—';
  return new Date(dStr).toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

const formatDateTime = (dStr) => {
  if (!dStr) return '—';
  return new Date(dStr).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const StudentBillingView = ({ student }) => {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Modal thanh toán & QR
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [qrTemplate, setQrTemplate] = useState('compact2');
  const [qrLoadError, setQrLoadError] = useState(false);
  const [paymentNote, setPaymentNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [copiedField, setCopiedField] = useState(null);

  const fetchInvoices = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await axios.get('/api/users/students/me/invoices');
      setInvoices(res.data || []);
    } catch (err) {
      console.error('Lỗi tải danh sách hóa đơn:', err);
      setError('Không thể tải danh sách hóa đơn. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, []);

  const openPaymentModal = (invoice) => {
    setSelectedInvoice(invoice);
    setPaymentNote(invoice.paymentNote || '');
    setQrTemplate('compact2');
    setQrLoadError(false);
    setFeedback(null);
  };

  const closePaymentModal = () => {
    setSelectedInvoice(null);
    setFeedback(null);
  };

  const handleCopy = async (fieldKey, value) => {
    try {
      await navigator.clipboard.writeText(String(value));
      setCopiedField(fieldKey);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Fallback
    }
  };

  const handleConfirmTransfer = async (e) => {
    e.preventDefault();
    if (!selectedInvoice) return;

    try {
      setSubmitting(true);
      setFeedback(null);
      const res = await axios.post(
        `/api/users/students/me/invoices/${selectedInvoice.id}/submit-payment`,
        { paymentNote }
      );
      const updated = res.data;
      setInvoices((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setSelectedInvoice(updated);
      setFeedback({
        type: 'success',
        text: 'Đã gửi xác nhận chuyển khoản! Quản trị viên sẽ kiểm tra giao dịch và cập nhật trạng thái.',
      });
    } catch (err) {
      const msg = err.response?.data?.errors?.[0]?.message || 'Không thể gửi xác nhận thanh toán.';
      setFeedback({ type: 'danger', text: msg });
    } finally {
      setSubmitting(false);
    }
  };

  const unpaidList = invoices.filter((i) => i.status === 'UNPAID');
  const pendingList = invoices.filter((i) => i.status === 'PENDING_CONFIRMATION');
  const paidList = invoices.filter((i) => i.status === 'PAID');

  const unpaidTotal = unpaidList.reduce((s, i) => s + (i.amount || 0), 0);
  const pendingTotal = pendingList.reduce((s, i) => s + (i.amount || 0), 0);
  const paidTotal = paidList.reduce((s, i) => s + (i.amount || 0), 0);

  const filteredInvoices = invoices.filter((inv) => {
    if (statusFilter === 'ALL') return true;
    return inv.status === statusFilter;
  });

  const activeQrUrl = selectedInvoice
    ? buildVietQrUrl({
        bankCode: selectedInvoice.bankCode,
        bankAccountNo: selectedInvoice.bankAccountNo,
        bankAccountName: selectedInvoice.bankAccountName,
        amount: selectedInvoice.amount,
        transferContent: selectedInvoice.transferContent,
        template: qrTemplate,
      })
    : '';

  return (
    <div className="d-flex flex-column gap-3">
      {/* Header & Thống kê */}
      <div className="card border rounded-1 p-3 bg-white">
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2 mb-3">
          <div>
            <h5 className="fw-bold text-dark mb-0">Học Phí & Thanh Toán Ngân Hàng (VietQR)</h5>
            <small className="text-secondary">
              Quét mã QR ngân hàng để thanh toán nhanh chóng, chính xác số tiền và nội dung chuyển khoản
            </small>
          </div>
          <button
            type="button"
            onClick={fetchInvoices}
            className="btn btn-outline-secondary btn-sm rounded-1 px-3"
            style={{ fontSize: '12px' }}
          >
            Làm mới
          </button>
        </div>

        <div className="row g-2">
          <div className="col-12 col-md-4">
            <div className="p-2 border rounded-1 bg-light text-center">
              <div className="text-danger small fw-semibold" style={{ fontSize: '11px' }}>
                CHƯA THANH TOÁN ({unpaidList.length})
              </div>
              <div className="fs-5 fw-bold text-danger">{formatVnd(unpaidTotal)}</div>
            </div>
          </div>
          <div className="col-6 col-md-4">
            <div className="p-2 border rounded-1 bg-light text-center">
              <div className="text-warning small fw-semibold" style={{ fontSize: '11px' }}>
                CHỜ XÁC NHẬN ({pendingList.length})
              </div>
              <div className="fs-5 fw-bold text-warning">{formatVnd(pendingTotal)}</div>
            </div>
          </div>
          <div className="col-6 col-md-4">
            <div className="p-2 border rounded-1 bg-light text-center">
              <div className="text-success small fw-semibold" style={{ fontSize: '11px' }}>
                ĐÃ THANH TOÁN ({paidList.length})
              </div>
              <div className="fs-5 fw-bold text-success">{formatVnd(paidTotal)}</div>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger border rounded-1 py-2 px-3 small mb-0">{error}</div>
      )}

      {/* Bảng danh sách hóa đơn */}
      <div className="card border rounded-1 bg-white">
        <div className="p-3 border-bottom d-flex flex-wrap justify-content-between align-items-center gap-2">
          <h6 className="fw-bold text-dark mb-0" style={{ fontSize: '14px' }}>
            Danh Sách Hóa Đơn ({filteredInvoices.length})
          </h6>
          <div className="btn-group btn-group-sm" role="group">
            {[
              { id: 'ALL', label: 'Tất cả' },
              { id: 'UNPAID', label: 'Chưa đóng' },
              { id: 'PENDING_CONFIRMATION', label: 'Chờ xác nhận' },
              { id: 'PAID', label: 'Đã đóng' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`btn rounded-1 ${
                  statusFilter === tab.id ? 'btn-dark' : 'btn-outline-secondary'
                }`}
                style={{ fontSize: '12px' }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="table-responsive">
          <table className="table table-sm table-hover align-middle mb-0" style={{ fontSize: '13px' }}>
            <thead className="table-light">
              <tr className="text-secondary" style={{ fontSize: '11.5px' }}>
                <th className="py-2 ps-3">MÃ HÓA ĐƠN</th>
                <th className="py-2">KHOẢN THU</th>
                <th className="py-2">LỚP</th>
                <th className="py-2 text-end">SỐ TIỀN</th>
                <th className="py-2 text-center">HẠN ĐÓNG</th>
                <th className="py-2 text-center">TRẠNG THÁI</th>
                <th className="py-2 text-end pe-3">THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" className="text-center py-4 text-muted">
                    Đang tải danh sách hóa đơn...
                  </td>
                </tr>
              ) : filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan="7" className="text-center py-4 text-muted">
                    Hiện chưa có hóa đơn nào phù hợp.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => {
                  const st = INVOICE_STATUS_META[inv.status] || {
                    label: inv.status,
                    cls: 'text-bg-secondary',
                  };
                  return (
                    <tr key={inv.id}>
                      <td className="ps-3 font-monospace fw-semibold text-dark">
                        {inv.invoiceCode}
                      </td>
                      <td>
                        <div className="fw-semibold text-dark">{inv.title}</div>
                        {inv.description && (
                          <div className="text-muted" style={{ fontSize: '11.5px' }}>
                            {inv.description}
                          </div>
                        )}
                      </td>
                      <td className="text-secondary">
                        {inv.class ? `${inv.class.className} (${inv.class.grade})` : '—'}
                      </td>
                      <td className="text-end fw-bold text-dark font-monospace">
                        {formatVnd(inv.amount)}
                      </td>
                      <td className="text-center text-secondary" style={{ fontSize: '12px' }}>
                        <div>{formatDateShort(inv.dueDate)}</div>
                        {inv.status === 'UNPAID' && (inv.overdueDays || 0) >= 1 && (
                          <span
                            className={`badge ${
                              inv.overdueDays >= 3 ? 'text-bg-danger' : 'text-bg-warning'
                            } mt-1`}
                            style={{ fontSize: '10px' }}
                          >
                            Quá hạn {inv.overdueDays} ngày
                          </span>
                        )}
                      </td>
                      <td className="text-center">
                        <span className={`badge ${st.cls} rounded-1`}>{st.label}</span>
                      </td>
                      <td className="text-end pe-3">
                        <button
                          type="button"
                          onClick={() => openPaymentModal(inv)}
                          className={`btn btn-sm rounded-1 px-2 ${
                            inv.status === 'UNPAID' ? 'btn-dark' : 'btn-outline-dark'
                          }`}
                          style={{ fontSize: '12px' }}
                        >
                          {inv.status === 'UNPAID'
                            ? '💳 Thanh toán & QR'
                            : inv.status === 'PENDING_CONFIRMATION'
                            ? 'Xem QR / Cập nhật'
                            : 'Xem chi tiết'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Thanh toán ngân hàng & Tạo mã VietQR */}
      {selectedInvoice && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}
          onClick={closePaymentModal}
        >
          <div
            className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-content rounded-1 border">
              <div className="modal-header py-2 px-3 bg-light">
                <div>
                  <h6 className="modal-title fw-bold text-dark mb-0">
                    Thanh Toán Chuyển Khoản Ngân Hàng — {selectedInvoice.invoiceCode}
                  </h6>
                  <small className="text-secondary" style={{ fontSize: '12px' }}>
                    {selectedInvoice.title}
                  </small>
                </div>
                <button type="button" className="btn-close" onClick={closePaymentModal} />
              </div>

              <div className="modal-body p-3">
                {feedback && (
                  <div className={`alert alert-${feedback.type} border rounded-1 py-2 px-3 small mb-3`}>
                    {feedback.text}
                  </div>
                )}

                <div className="row g-3 align-items-start">
                  {/* Cột trái: Mã VietQR */}
                  <div className="col-12 col-md-5 text-center">
                    <div className="border rounded-1 p-3 bg-light">
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <span className="small fw-semibold text-dark">Mã VietQR</span>
                        <select
                          className="form-select form-select-sm rounded-1"
                          style={{ width: 'auto', fontSize: '11.5px' }}
                          value={qrTemplate}
                          onChange={(e) => {
                            setQrTemplate(e.target.value);
                            setQrLoadError(false);
                          }}
                        >
                          <option value="compact2">Đầy đủ (Compact 2)</option>
                          <option value="qr_only">Chỉ mã QR</option>
                          <option value="print">Bản in</option>
                        </select>
                      </div>

                      {!qrLoadError ? (
                        <img
                          src={activeQrUrl}
                          alt={`VietQR ${selectedInvoice.invoiceCode}`}
                          className="img-fluid rounded-1 border bg-white p-1"
                          style={{ maxHeight: '300px' }}
                          onError={() => setQrLoadError(true)}
                        />
                      ) : (
                        <div className="p-4 border rounded-1 bg-white text-muted small">
                          Không tải được ảnh VietQR (kiểm tra kết nối internet). Vui lòng chuyển khoản thủ công theo thông tin bên phải.
                        </div>
                      )}

                      <div className="d-flex justify-content-center gap-2 mt-2">
                        <a
                          href={activeQrUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          download={`VietQR-${selectedInvoice.invoiceCode}.png`}
                          className="btn btn-outline-dark btn-sm rounded-1"
                          style={{ fontSize: '11.5px' }}
                        >
                          ⬇ Mở / Tải mã QR
                        </a>
                      </div>
                      <div className="text-muted mt-2" style={{ fontSize: '11px' }}>
                        Mở App Ngân hàng bất kỳ và chọn <strong>Quét mã QR</strong>. Số tiền và nội dung sẽ được tự động điền.
                      </div>
                    </div>
                  </div>

                  {/* Cột phải: Thông tin chuyển khoản + Xác nhận */}
                  <div className="col-12 col-md-7 d-flex flex-column gap-2">
                    <div className="border rounded-1 p-3 bg-white">
                      <div className="d-flex justify-content-between align-items-center border-bottom pb-2 mb-2">
                        <span className="fw-bold text-dark small">Thông Tin Chuyển Khoản</span>
                        <span
                          className={`badge ${
                            (INVOICE_STATUS_META[selectedInvoice.status] || {}).cls || 'text-bg-secondary'
                          } rounded-1`}
                        >
                          {(INVOICE_STATUS_META[selectedInvoice.status] || {}).label || selectedInvoice.status}
                        </span>
                      </div>

                      <div className="d-flex flex-column gap-2 small">
                        <div className="d-flex justify-content-between align-items-center">
                          <span className="text-secondary">Ngân hàng:</span>
                          <span className="fw-semibold text-dark">
                            {getBankLabel(selectedInvoice.bankCode)}
                          </span>
                        </div>

                        <div className="d-flex justify-content-between align-items-center">
                          <span className="text-secondary">Số tài khoản:</span>
                          <div className="d-flex align-items-center gap-2">
                            <code className="fw-bold text-dark fs-6">{selectedInvoice.bankAccountNo}</code>
                            <button
                              type="button"
                              onClick={() => handleCopy('acc', selectedInvoice.bankAccountNo)}
                              className="btn btn-outline-secondary btn-sm py-0 px-2 rounded-1"
                              style={{ fontSize: '11px' }}
                            >
                              {copiedField === 'acc' ? 'Đã chép ✓' : 'Chép'}
                            </button>
                          </div>
                        </div>

                        <div className="d-flex justify-content-between align-items-center">
                          <span className="text-secondary">Chủ tài khoản:</span>
                          <span className="fw-semibold text-dark text-uppercase">
                            {selectedInvoice.bankAccountName}
                          </span>
                        </div>

                        <div className="d-flex justify-content-between align-items-center">
                          <span className="text-secondary">Số tiền:</span>
                          <div className="d-flex align-items-center gap-2">
                            <span className="fw-bold text-danger fs-6">
                              {formatVnd(selectedInvoice.amount)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy('amount', selectedInvoice.amount)}
                              className="btn btn-outline-secondary btn-sm py-0 px-2 rounded-1"
                              style={{ fontSize: '11px' }}
                            >
                              {copiedField === 'amount' ? 'Đã chép ✓' : 'Chép'}
                            </button>
                          </div>
                        </div>

                        <div className="p-2 bg-light border rounded-1 mt-1">
                          <div className="d-flex justify-content-between align-items-center mb-1">
                            <span className="text-secondary" style={{ fontSize: '11.5px' }}>
                              Nội dung chuyển khoản (bắt buộc giữ nguyên):
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy('content', selectedInvoice.transferContent)}
                              className="btn btn-dark btn-sm py-0 px-2 rounded-1"
                              style={{ fontSize: '11px' }}
                            >
                              {copiedField === 'content' ? 'Đã chép ✓' : 'Chép nội dung'}
                            </button>
                          </div>
                          <code className="fw-bold text-dark">{selectedInvoice.transferContent}</code>
                        </div>
                      </div>
                    </div>

                    {/* Form xác nhận đã chuyển khoản */}
                    {selectedInvoice.status === 'PAID' ? (
                      <div className="alert alert-success border rounded-1 py-2 px-3 small mb-0">
                        ✅ Hóa đơn này đã được xác nhận thanh toán vào lúc{' '}
                        <strong>{formatDateTime(selectedInvoice.paidAt)}</strong>.
                      </div>
                    ) : selectedInvoice.status === 'CANCELLED' ? (
                      <div className="alert alert-secondary border rounded-1 py-2 px-3 small mb-0">
                        Hóa đơn này đã bị hủy.
                      </div>
                    ) : (
                      <form onSubmit={handleConfirmTransfer} className="border rounded-1 p-3 bg-light">
                        <div className="fw-semibold text-dark small mb-2">
                          Xác nhận sau khi bạn đã chuyển khoản thành công
                        </div>
                        <div className="mb-2">
                          <label className="form-label text-secondary small mb-1" style={{ fontSize: '11.5px' }}>
                            Mã giao dịch ngân hàng / Ghi chú (không bắt buộc)
                          </label>
                          <input
                            type="text"
                            className="form-control form-control-sm rounded-1"
                            placeholder="VD: FT24349123456 - Chuyển từ MB Bank"
                            value={paymentNote}
                            onChange={(e) => setPaymentNote(e.target.value)}
                            maxLength={300}
                          />
                        </div>
                        {selectedInvoice.studentSubmittedAt && (
                          <div className="text-muted mb-2" style={{ fontSize: '11.5px' }}>
                            Đã gửi xác nhận gần nhất: {formatDateTime(selectedInvoice.studentSubmittedAt)}
                          </div>
                        )}
                        <div className="d-flex justify-content-end gap-2">
                          <button
                            type="button"
                            onClick={closePaymentModal}
                            className="btn btn-outline-secondary btn-sm rounded-1"
                          >
                            Đóng
                          </button>
                          <button
                            type="submit"
                            disabled={submitting}
                            className="btn btn-success btn-sm rounded-1 px-3 fw-semibold"
                          >
                            {submitting
                              ? 'Đang gửi...'
                              : selectedInvoice.status === 'PENDING_CONFIRMATION'
                              ? 'Cập nhật ghi chú chuyển khoản'
                              : '✓ Tôi đã chuyển khoản'}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentBillingView;
