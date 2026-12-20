import React, { useState } from 'react';
import axios from 'axios';
import { formatVnd } from '../../utils/vietqr';

const formatDateShort = (dStr) => {
  if (!dStr) return '—';
  return new Date(dStr).toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

const isStudentActiveForInvoice = (inv) => {
  const enrollments = inv?.student?.enrollments || [];
  if (enrollments.length === 0) return false;
  if (inv.classId) {
    return enrollments.some((e) => e.classId === inv.classId && e.status === 'ACTIVE');
  }
  return enrollments.some((e) => e.status === 'ACTIVE');
};

export const StudentOverdueModal = ({ invoices = [], onClose, onGoToBilling }) => {
  if (!invoices || invoices.length === 0) return null;

  const maxDays = Math.max(...invoices.map((i) => i.overdueDays || 0));
  const totalAmount = invoices.reduce((sum, i) => sum + (i.amount || 0), 0);

  const isCritical = maxDays >= 3;
  const isWarning = maxDays === 2;

  return (
    <div
      className="modal d-block"
      tabIndex="-1"
      style={{ backgroundColor: 'rgba(15, 32, 50, 0.58)', zIndex: 1060 }}
    >
      <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <div className="modal-content">
          <div className="modal-header py-3 px-4">
            <div className="d-flex align-items-center gap-2">
              <span
                className="gl-icon-box"
                style={{
                  width: '38px',
                  height: '38px',
                  background: isCritical ? '#FDEEEF' : '#FEF6E8',
                  borderColor: isCritical ? '#F5C7C9' : '#F5DDB4',
                  color: isCritical ? '#9E2A2B' : '#9A5B13',
                }}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
              </span>
              <div>
                <h6 className="modal-title fw-bold mb-0" style={{ color: isCritical ? '#9E2A2B' : '#1F354D' }}>
                  {isCritical
                    ? `Cảnh báo nghiêm trọng: Học phí quá hạn ${maxDays} ngày`
                    : isWarning
                    ? 'Nhắc nhở: Học phí quá hạn ngày thứ 2'
                    : 'Thông báo: Bạn có hóa đơn học phí quá hạn'}
                </h6>
                <small className="text-secondary">
                  {invoices.length} hóa đơn chưa thanh toán · Tổng cộng:{' '}
                  <strong className="text-danger">{formatVnd(totalAmount)}</strong>
                </small>
              </div>
            </div>
            <button type="button" className="btn-close" onClick={onClose} />
          </div>

          <div className="modal-body p-4">
            <div className={`alert ${isCritical ? 'alert-danger' : 'alert-warning'} small mb-3`}>
              {isCritical ? (
                <>
                  Hóa đơn học phí của bạn đã <strong>quá hạn {maxDays} ngày</strong>. Thông báo đã được gửi lên{' '}
                  <strong>Quản trị viên</strong> để xem xét gia hạn hoặc tạm dừng/cho nghỉ học. Vui lòng thanh toán ngay hoặc liên hệ trung tâm!
                </>
              ) : isWarning ? (
                <>
                  Hóa đơn học phí của bạn đã <strong>quá hạn ngày thứ 2</strong> và hệ thống đã gửi thông báo cho{' '}
                  <strong>Quản trị viên</strong>. Vui lòng hoàn tất chuyển khoản sớm để tránh gián đoạn việc học.
                </>
              ) : (
                <>
                  Bạn có hóa đơn học phí đã <strong>quá hạn 1 ngày</strong>. Vui lòng mở mục{' '}
                  <strong>Học phí & Thanh toán</strong> để quét mã VietQR thanh toán sớm nhé.
                </>
              )}
            </div>

            <div className="table-responsive border rounded-1">
              <table className="table table-sm align-middle mb-0" style={{ fontSize: '13px' }}>
                <thead className="table-light">
                  <tr style={{ fontSize: '11.5px' }}>
                    <th className="ps-3 py-2">MÃ HĐ</th>
                    <th className="py-2">KHOẢN THU</th>
                    <th className="py-2 text-center">HẠN ĐÓNG</th>
                    <th className="py-2 text-center">QUÁ HẠN</th>
                    <th className="py-2 text-end pe-3">SỐ TIỀN</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="ps-3 font-monospace fw-semibold">{inv.invoiceCode}</td>
                      <td>
                        <div className="fw-semibold text-dark">{inv.title}</div>
                        {inv.class && (
                          <div className="text-muted" style={{ fontSize: '11px' }}>
                            Lớp {inv.class.className}
                          </div>
                        )}
                      </td>
                      <td className="text-center text-secondary">{formatDateShort(inv.dueDate)}</td>
                      <td className="text-center">
                        <span className={`badge ${inv.overdueDays >= 3 ? 'text-bg-danger' : 'text-bg-warning'}`}>
                          Quá hạn {inv.overdueDays} ngày
                        </span>
                      </td>
                      <td className="text-end pe-3 fw-bold font-monospace text-danger">
                        {formatVnd(inv.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="modal-footer py-2 px-4">
            <button type="button" className="btn btn-outline-secondary btn-sm px-3" onClick={onClose}>
              Đã hiểu, để sau
            </button>
            <button type="button" className="btn btn-dark btn-sm px-4" onClick={onGoToBilling}>
              Đi tới thanh toán QR ngay →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const AdminOverdueModal = ({
  invoices = [],
  onClose,
  onGoToInvoices,
  onInvoiceUpdated,
}) => {
  const [busyId, setBusyId] = useState(null);
  const [feedback, setFeedback] = useState(null);

  if (!invoices || invoices.length === 0) return null;

  const criticalInvoices = invoices.filter((i) => (i.overdueDays || 0) >= 3);
  const day2Invoices = invoices.filter((i) => (i.overdueDays || 0) === 2);

  const handleExtend = async (inv, days) => {
    try {
      setBusyId(inv.id);
      setFeedback(null);
      const { data } = await axios.patch(`/api/users/invoices/${inv.id}/due-date`, {
        extendDays: days,
      });
      setFeedback({
        type: 'success',
        text: `Đã gia hạn thêm ${days} ngày cho hóa đơn ${inv.invoiceCode} (${inv.student?.studentName}).`,
      });
      if (onInvoiceUpdated) onInvoiceUpdated(data);
    } catch (err) {
      setFeedback({
        type: 'danger',
        text: err.response?.data?.errors?.[0]?.message || 'Không thể gia hạn hóa đơn.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDropStudent = async (inv) => {
    const ok = window.confirm(
      `Xác nhận cho nghỉ học (DROPPED) đối với học sinh ${inv.student?.studentName} (${inv.studentId})` +
        `${inv.class ? ` tại lớp ${inv.class.className}` : ''} do quá hạn học phí ${inv.overdueDays} ngày?\n` +
        `Lịch sử điểm danh, điểm số và hóa đơn sẽ vẫn được giữ lại.`
    );
    if (!ok) return;

    try {
      setBusyId(inv.id);
      setFeedback(null);
      const { data } = await axios.post(`/api/users/invoices/${inv.id}/drop-student`);
      setFeedback({ type: 'warning', text: data.message });
      if (onInvoiceUpdated && data.invoice) onInvoiceUpdated(data.invoice);
    } catch (err) {
      setFeedback({
        type: 'danger',
        text: err.response?.data?.errors?.[0]?.message || 'Không thể đánh dấu nghỉ học.',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      className="modal d-block"
      tabIndex="-1"
      style={{ backgroundColor: 'rgba(15, 32, 50, 0.58)', zIndex: 1060 }}
    >
      <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">
        <div className="modal-content">
          <div className="modal-header py-3 px-4">
            <div className="d-flex align-items-center gap-2">
              <span
                className="gl-icon-box"
                style={{
                  width: '38px',
                  height: '38px',
                  background: criticalInvoices.length > 0 ? '#FDEEEF' : '#FEF6E8',
                  borderColor: criticalInvoices.length > 0 ? '#F5C7C9' : '#F5DDB4',
                  color: criticalInvoices.length > 0 ? '#9E2A2B' : '#9A5B13',
                }}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              </span>
              <div>
                <h6 className="modal-title fw-bold mb-0">
                  Cảnh Báo Học Phí Quá Hạn ({invoices.length} hóa đơn)
                </h6>
                <small className="text-secondary">
                  Quá hạn ≥ 3 ngày: <strong className="text-danger">{criticalInvoices.length}</strong> · Quá hạn ngày thứ 2:{' '}
                  <strong className="text-warning">{day2Invoices.length}</strong>
                </small>
              </div>
            </div>
            <button type="button" className="btn-close" onClick={onClose} />
          </div>

          <div className="modal-body p-4 d-flex flex-column gap-4">
            {feedback && (
              <div className={`alert alert-${feedback.type} small py-2 px-3 mb-0`}>
                {feedback.text}
              </div>
            )}

            {/* Mức 3: Quá hạn >= 3 ngày -> Cần Admin quyết định gia hạn hoặc cho nghỉ học */}
            {criticalInvoices.length > 0 && (
              <div>
                <div className="d-flex align-items-center gap-2 mb-2">
                  <span className="badge text-bg-danger">Mức 3 · Quá hạn ≥ 3 ngày</span>
                  <span className="fw-bold text-dark small">
                    Cần xem xét gia hạn thêm thời gian hoặc cho nghỉ học ({criticalInvoices.length})
                  </span>
                </div>
                <div className="table-responsive border rounded-1">
                  <table className="table table-sm align-middle mb-0" style={{ fontSize: '12.5px' }}>
                    <thead className="table-light">
                      <tr style={{ fontSize: '11px' }}>
                        <th className="ps-3 py-2">HỌC SINH</th>
                        <th className="py-2">HÓA ĐƠN</th>
                        <th className="py-2 text-center">HẠN ĐÓNG</th>
                        <th className="py-2 text-center">QUÁ HẠN</th>
                        <th className="py-2 text-end">SỐ TIỀN</th>
                        <th className="py-2 text-end pe-3">XỬ LÝ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {criticalInvoices.map((inv) => {
                        const isActive = isStudentActiveForInvoice(inv);
                        const isBusy = busyId === inv.id;
                        return (
                          <tr key={inv.id}>
                            <td className="ps-3">
                              <div className="fw-semibold text-dark">
                                {inv.student?.studentName || inv.studentId}
                              </div>
                              <div className="text-muted" style={{ fontSize: '11px' }}>
                                {inv.studentId}
                                {inv.class ? ` · ${inv.class.className}` : ''}
                                {!isActive && (
                                  <span className="badge text-bg-secondary ms-1" style={{ fontSize: '10px' }}>
                                    Đã ngừng học
                                  </span>
                                )}
                              </div>
                            </td>
                            <td>
                              <div className="font-monospace fw-semibold">{inv.invoiceCode}</div>
                              <div className="text-muted" style={{ fontSize: '11px' }}>{inv.title}</div>
                            </td>
                            <td className="text-center text-secondary">{formatDateShort(inv.dueDate)}</td>
                            <td className="text-center">
                              <span className="badge text-bg-danger">Quá {inv.overdueDays} ngày</span>
                            </td>
                            <td className="text-end fw-bold font-monospace text-danger">
                              {formatVnd(inv.amount)}
                            </td>
                            <td className="text-end pe-3">
                              <div className="d-flex justify-content-end gap-1 flex-wrap">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleExtend(inv, 3)}
                                  className="btn btn-outline-dark btn-sm py-0 px-2"
                                  style={{ fontSize: '11px' }}
                                >
                                  +3 ngày
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleExtend(inv, 7)}
                                  className="btn btn-outline-dark btn-sm py-0 px-2"
                                  style={{ fontSize: '11px' }}
                                >
                                  +7 ngày
                                </button>
                                {isActive && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleDropStudent(inv)}
                                    className="btn btn-outline-danger btn-sm py-0 px-2"
                                    style={{ fontSize: '11px' }}
                                  >
                                    Cho nghỉ học
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Mức 2: Quá hạn ngày thứ 2 -> Cảnh báo cho Admin nắm thông tin */}
            {day2Invoices.length > 0 && (
              <div>
                <div className="d-flex align-items-center gap-2 mb-2">
                  <span className="badge text-bg-warning">Mức 2 · Quá hạn 2 ngày</span>
                  <span className="fw-bold text-dark small">
                    Đã gửi cảnh báo tới học sinh & thông báo cho Admin ({day2Invoices.length})
                  </span>
                </div>
                <div className="table-responsive border rounded-1">
                  <table className="table table-sm align-middle mb-0" style={{ fontSize: '12.5px' }}>
                    <thead className="table-light">
                      <tr style={{ fontSize: '11px' }}>
                        <th className="ps-3 py-2">HỌC SINH</th>
                        <th className="py-2">HÓA ĐƠN</th>
                        <th className="py-2 text-center">HẠN ĐÓNG</th>
                        <th className="py-2 text-end">SỐ TIỀN</th>
                        <th className="py-2 text-end pe-3">GIA HẠN NHANH</th>
                      </tr>
                    </thead>
                    <tbody>
                      {day2Invoices.map((inv) => (
                        <tr key={inv.id}>
                          <td className="ps-3">
                            <span className="fw-semibold text-dark">
                              {inv.student?.studentName || inv.studentId}
                            </span>{' '}
                            <span className="text-muted" style={{ fontSize: '11px' }}>
                              ({inv.studentId}{inv.class ? ` · ${inv.class.className}` : ''})
                            </span>
                          </td>
                          <td>
                            <span className="font-monospace fw-semibold me-2">{inv.invoiceCode}</span>
                            <span className="text-muted">{inv.title}</span>
                          </td>
                          <td className="text-center text-secondary">{formatDateShort(inv.dueDate)}</td>
                          <td className="text-end fw-bold font-monospace">{formatVnd(inv.amount)}</td>
                          <td className="text-end pe-3">
                            <button
                              type="button"
                              disabled={busyId === inv.id}
                              onClick={() => handleExtend(inv, 3)}
                              className="btn btn-outline-dark btn-sm py-0 px-2"
                              style={{ fontSize: '11px' }}
                            >
                              +3 ngày
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          <div className="modal-footer py-2 px-4">
            <button type="button" className="btn btn-outline-secondary btn-sm px-3" onClick={onClose}>
              Đóng tạm thời
            </button>
            <button type="button" className="btn btn-dark btn-sm px-4" onClick={onGoToInvoices}>
              Mở quản lý Hóa đơn & Học phí →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
