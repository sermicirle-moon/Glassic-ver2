import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  VIET_BANKS,
  buildVietQrUrl,
  formatVnd,
  getBankLabel,
  INVOICE_STATUS_META,
} from '../../utils/vietqr';

const BANK_PREF_STORAGE_KEY = 'glassic_admin_bank_config';

const getDefaultDueDate = () => {
  const d = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
};

const formatDateShort = (dStr) => {
  if (!dStr) return '—';
  return new Date(dStr).toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

const InvoiceManagementView = () => {
  const [invoices, setInvoices] = useState([]);
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);

  // Bộ lọc
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Modal tạo hóa đơn
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    mode: 'STUDENT',
    studentId: '',
    classId: '',
    title: '',
    description: '',
    amount: '',
    dueDate: getDefaultDueDate(),
    bankCode: 'MB',
    bankAccountNo: '',
    bankAccountName: '',
  });

  // Modal xem QR
  const [qrInvoice, setQrInvoice] = useState(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(BANK_PREF_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        setForm((prev) => ({
          ...prev,
          bankCode: parsed.bankCode || prev.bankCode,
          bankAccountNo: parsed.bankAccountNo || '',
          bankAccountName: parsed.bankAccountName || '',
        }));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const fetchAll = async () => {
    try {
      setLoading(true);
      setError(null);
      const [invRes, clsRes, stuRes] = await Promise.all([
        axios.get('/api/users/invoices'),
        axios.get('/api/users/classes'),
        axios.get('/api/users/students'),
      ]);
      setInvoices(invRes.data || []);
      setClasses(clsRes.data || []);
      setStudents(stuRes.data || []);
    } catch (err) {
      console.error('Lỗi tải dữ liệu hóa đơn:', err);
      setError('Không thể tải danh sách hóa đơn.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handleCreateInvoice = async (e) => {
    e.preventDefault();
    setCreating(true);
    setMessage(null);
    setError(null);

    try {
      try {
        localStorage.setItem(
          BANK_PREF_STORAGE_KEY,
          JSON.stringify({
            bankCode: form.bankCode,
            bankAccountNo: form.bankAccountNo,
            bankAccountName: form.bankAccountName,
          })
        );
      } catch {
        // ignore
      }

      const payload = {
        mode: form.mode,
        studentId: form.mode === 'STUDENT' ? form.studentId : undefined,
        classId: form.classId || undefined,
        title: form.title,
        description: form.description,
        amount: Number(form.amount),
        dueDate: form.dueDate || undefined,
        bankCode: form.bankCode,
        bankAccountNo: form.bankAccountNo,
        bankAccountName: form.bankAccountName,
      };

      const res = await axios.post('/api/users/invoices', payload);
      const created = res.data?.invoices || [];
      setInvoices((prev) => [...created, ...prev]);
      setShowCreateModal(false);
      setForm((prev) => ({
        ...prev,
        studentId: '',
        title: '',
        description: '',
        amount: '',
        dueDate: getDefaultDueDate(),
      }));
      setMessage(`Đã tạo thành công ${created.length} hóa đơn kèm mã VietQR!`);
    } catch (err) {
      const msg = err.response?.data?.errors?.[0]?.message || 'Không thể tạo hóa đơn.';
      setError(msg);
    } finally {
      setCreating(false);
    }
  };

  const handleUpdateStatus = async (invoiceId, nextStatus) => {
    try {
      setError(null);
      const res = await axios.patch(`/api/users/invoices/${invoiceId}/status`, {
        status: nextStatus,
      });
      setInvoices((prev) => prev.map((inv) => (inv.id === invoiceId ? res.data : inv)));
      if (qrInvoice && qrInvoice.id === invoiceId) {
        setQrInvoice(res.data);
      }
    } catch (err) {
      const msg = err.response?.data?.errors?.[0]?.message || 'Không thể cập nhật trạng thái hóa đơn.';
      setError(msg);
    }
  };

  const handleExtendDueDate = async (inv) => {
    const raw = window.prompt(
      `Nhập số ngày muốn gia hạn thêm cho hóa đơn ${inv.invoiceCode} (${inv.student?.studentName}):`,
      '7'
    );
    if (raw === null) return;
    const days = Number(raw.trim());
    if (!Number.isInteger(days) || days <= 0 || days > 365) {
      setError('Số ngày gia hạn phải là số nguyên từ 1 đến 365.');
      return;
    }
    try {
      setError(null);
      setMessage(null);
      const res = await axios.patch(`/api/users/invoices/${inv.id}/due-date`, { extendDays: days });
      setInvoices((prev) => prev.map((item) => (item.id === inv.id ? res.data : item)));
      setMessage(`Đã gia hạn thêm ${days} ngày cho hóa đơn ${inv.invoiceCode}.`);
    } catch (err) {
      setError(err.response?.data?.errors?.[0]?.message || 'Không thể gia hạn hóa đơn.');
    }
  };

  const handleDropStudent = async (inv) => {
    const ok = window.confirm(
      `Xác nhận cho nghỉ học (DROPPED) học sinh ${inv.student?.studentName} (${inv.studentId})` +
        `${inv.class ? ` tại lớp ${inv.class.className}` : ''} do quá hạn học phí ${inv.overdueDays} ngày?`
    );
    if (!ok) return;
    try {
      setError(null);
      setMessage(null);
      const res = await axios.post(`/api/users/invoices/${inv.id}/drop-student`);
      if (res.data?.invoice) {
        setInvoices((prev) => prev.map((item) => (item.id === inv.id ? res.data.invoice : item)));
      }
      setMessage(res.data?.message || 'Đã đánh dấu học sinh nghỉ học.');
    } catch (err) {
      setError(err.response?.data?.errors?.[0]?.message || 'Không thể đánh dấu nghỉ học.');
    }
  };

  const handleDeleteInvoice = async (invoiceId) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa hóa đơn này không?')) return;
    try {
      setError(null);
      await axios.delete(`/api/users/invoices/${invoiceId}`);
      setInvoices((prev) => prev.filter((inv) => inv.id !== invoiceId));
      if (qrInvoice && qrInvoice.id === invoiceId) {
        setQrInvoice(null);
      }
    } catch (err) {
      const msg = err.response?.data?.errors?.[0]?.message || 'Không thể xóa hóa đơn.';
      setError(msg);
    }
  };

  const unpaidList = invoices.filter((i) => i.status === 'UNPAID');
  const pendingList = invoices.filter((i) => i.status === 'PENDING_CONFIRMATION');
  const paidList = invoices.filter((i) => i.status === 'PAID');

  const filteredInvoices = invoices.filter((inv) => {
    if (statusFilter !== 'ALL' && inv.status !== statusFilter) return false;
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      (inv.invoiceCode || '').toLowerCase().includes(q) ||
      (inv.title || '').toLowerCase().includes(q) ||
      (inv.student?.studentName || '').toLowerCase().includes(q) ||
      (inv.studentId || '').toLowerCase().includes(q)
    );
  });

  const previewQrUrl =
    form.bankCode && form.bankAccountNo
      ? buildVietQrUrl({
          bankCode: form.bankCode,
          bankAccountNo: form.bankAccountNo,
          bankAccountName: form.bankAccountName || 'GLASSIC',
          amount: Number(form.amount) || 0,
          transferContent: `GLASSIC ${form.studentId || 'HOCPHI'}`,
          template: 'compact2',
        })
      : '';

  return (
    <div className="d-flex flex-column gap-3">
      {/* Header & Thống kê */}
      <div className="card border rounded-1 p-3 bg-white">
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2 mb-3">
          <div>
            <h5 className="fw-bold text-dark mb-0">Quản Lý Hóa Đơn & Thanh Toán Ngân Hàng (QR)</h5>
            <small className="text-secondary">
              Tạo hóa đơn học phí theo học sinh hoặc theo lớp, tự động sinh mã VietQR và xác nhận thanh toán
            </small>
          </div>
          <div className="d-flex gap-2">
            <button
              type="button"
              onClick={fetchAll}
              className="btn btn-outline-secondary btn-sm rounded-1 px-3"
            >
              Làm mới
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setMessage(null);
                setShowCreateModal(true);
              }}
              className="btn btn-dark btn-sm rounded-1 px-3 fw-semibold"
            >
              + Tạo hóa đơn mới
            </button>
          </div>
        </div>

        <div className="row g-2">
          <div className="col-12 col-md-4">
            <div className="p-2 border rounded-1 bg-light text-center">
              <div className="text-success small fw-semibold" style={{ fontSize: '11px' }}>
                ĐÃ THU ({paidList.length} HÓA ĐƠN)
              </div>
              <div className="fs-5 fw-bold text-success">
                {formatVnd(paidList.reduce((s, i) => s + (i.amount || 0), 0))}
              </div>
            </div>
          </div>
          <div className="col-6 col-md-4">
            <div className="p-2 border rounded-1 bg-light text-center">
              <div className="text-warning small fw-semibold" style={{ fontSize: '11px' }}>
                CHỜ XÁC NHẬN ({pendingList.length})
              </div>
              <div className="fs-5 fw-bold text-warning">
                {formatVnd(pendingList.reduce((s, i) => s + (i.amount || 0), 0))}
              </div>
            </div>
          </div>
          <div className="col-6 col-md-4">
            <div className="p-2 border rounded-1 bg-light text-center">
              <div className="text-danger small fw-semibold" style={{ fontSize: '11px' }}>
                CHƯA THANH TOÁN ({unpaidList.length})
              </div>
              <div className="fs-5 fw-bold text-danger">
                {formatVnd(unpaidList.reduce((s, i) => s + (i.amount || 0), 0))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {message && (
        <div className="alert alert-success border rounded-1 py-2 px-3 small mb-0">{message}</div>
      )}
      {error && (
        <div className="alert alert-danger border rounded-1 py-2 px-3 small mb-0">{error}</div>
      )}

      {/* Bảng danh sách hóa đơn */}
      <div className="card border rounded-1 bg-white">
        <div className="p-3 border-bottom d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div className="btn-group btn-group-sm" role="group">
            {[
              { id: 'ALL', label: `Tất cả (${invoices.length})` },
              { id: 'PENDING_CONFIRMATION', label: `Chờ xác nhận (${pendingList.length})` },
              { id: 'UNPAID', label: `Chưa đóng (${unpaidList.length})` },
              { id: 'PAID', label: `Đã đóng (${paidList.length})` },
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

          <input
            type="text"
            className="form-control form-control-sm rounded-1"
            style={{ maxWidth: '280px' }}
            placeholder="Tìm mã HĐ, học sinh, tiêu đề..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="table-responsive">
          <table className="table table-sm table-hover align-middle mb-0" style={{ fontSize: '12.5px' }}>
            <thead className="table-light">
              <tr className="text-secondary" style={{ fontSize: '11px' }}>
                <th className="py-2 ps-3">MÃ HĐ</th>
                <th className="py-2">HỌC SINH</th>
                <th className="py-2">KHOẢN THU</th>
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
                    Chưa có hóa đơn nào. Bấm "+ Tạo hóa đơn mới" để bắt đầu.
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
                        <div>{inv.invoiceCode}</div>
                        <div className="text-muted" style={{ fontSize: '10.5px' }}>
                          {inv.bankCode} • {inv.bankAccountNo}
                        </div>
                      </td>
                      <td>
                        <div className="fw-semibold text-dark">
                          {inv.student?.studentName || inv.studentId}
                        </div>
                        <div className="text-muted" style={{ fontSize: '11px' }}>
                          {inv.studentId}
                          {inv.class ? ` • ${inv.class.className}` : ''}
                        </div>
                      </td>
                      <td>
                        <div className="fw-semibold text-dark">{inv.title}</div>
                        {inv.paymentNote && (
                          <div className="text-primary" style={{ fontSize: '11px' }}>
                            Ghi chú CK: {inv.paymentNote}
                          </div>
                        )}
                      </td>
                      <td className="text-end fw-bold font-monospace text-dark">
                        {formatVnd(inv.amount)}
                      </td>
                      <td className="text-center text-secondary">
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
                        <div className="d-flex justify-content-end gap-1 flex-wrap">
                          <button
                            type="button"
                            onClick={() => setQrInvoice(inv)}
                            className="btn btn-outline-dark btn-sm rounded-1 py-0 px-2"
                            style={{ fontSize: '11.5px' }}
                          >
                            QR
                          </button>
                          {inv.status !== 'PAID' ? (
                            <button
                              type="button"
                              onClick={() => handleUpdateStatus(inv.id, 'PAID')}
                              className="btn btn-success btn-sm rounded-1 py-0 px-2"
                              style={{ fontSize: '11.5px' }}
                            >
                              Xác nhận thu
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleUpdateStatus(inv.id, 'UNPAID')}
                              className="btn btn-outline-warning btn-sm rounded-1 py-0 px-2"
                              style={{ fontSize: '11.5px' }}
                            >
                              Hoàn tác
                            </button>
                          )}
                          {inv.status === 'UNPAID' && (
                            <button
                              type="button"
                              onClick={() => handleExtendDueDate(inv)}
                              className="btn btn-outline-secondary btn-sm rounded-1 py-0 px-2"
                              style={{ fontSize: '11.5px' }}
                            >
                              Gia hạn
                            </button>
                          )}
                          {inv.status === 'UNPAID' &&
                            (inv.overdueDays || 0) >= 3 &&
                            (inv.student?.enrollments || []).some(
                              (e) => e.status === 'ACTIVE' && (!inv.classId || e.classId === inv.classId)
                            ) && (
                              <button
                                type="button"
                                onClick={() => handleDropStudent(inv)}
                                className="btn btn-outline-danger btn-sm rounded-1 py-0 px-2"
                                style={{ fontSize: '11.5px' }}
                              >
                                Cho nghỉ học
                              </button>
                            )}
                          <button
                            type="button"
                            onClick={() => handleDeleteInvoice(inv.id)}
                            className="btn btn-outline-danger btn-sm rounded-1 py-0 px-2"
                            style={{ fontSize: '11.5px' }}
                          >
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Tạo hóa đơn mới */}
      {showCreateModal && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}
          onClick={() => setShowCreateModal(false)}
        >
          <div
            className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-content rounded-1 border">
              <div className="modal-header py-2 px-3 bg-light">
                <h6 className="modal-title fw-bold text-dark mb-0">
                  Tạo Hóa Đơn Thanh Toán Ngân Hàng (VietQR)
                </h6>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setShowCreateModal(false)}
                />
              </div>

              <form onSubmit={handleCreateInvoice}>
                <div className="modal-body p-3">
                  <div className="row g-3">
                    <div className="col-12 col-md-7">
                      <div className="mb-2">
                        <label className="form-label small fw-semibold text-secondary mb-1">
                          Đối tượng áp dụng
                        </label>
                        <div className="btn-group btn-group-sm w-100">
                          <button
                            type="button"
                            className={`btn rounded-1 ${
                              form.mode === 'STUDENT' ? 'btn-dark' : 'btn-outline-secondary'
                            }`}
                            onClick={() => setForm({ ...form, mode: 'STUDENT' })}
                          >
                            1 Học sinh
                          </button>
                          <button
                            type="button"
                            className={`btn rounded-1 ${
                              form.mode === 'CLASS' ? 'btn-dark' : 'btn-outline-secondary'
                            }`}
                            onClick={() => setForm({ ...form, mode: 'CLASS' })}
                          >
                            Cả lớp học (hàng loạt)
                          </button>
                        </div>
                      </div>

                      {form.mode === 'STUDENT' ? (
                        <div className="mb-2">
                          <label className="form-label small fw-semibold text-secondary mb-1">
                            Học sinh *
                          </label>
                          <select
                            className="form-select form-select-sm rounded-1"
                            value={form.studentId}
                            onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                            required
                          >
                            <option value="">-- Chọn học sinh --</option>
                            {students.map((s) => (
                              <option key={s.studentId} value={s.studentId}>
                                {s.studentName} ({s.studentId})
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <div className="mb-2">
                          <label className="form-label small fw-semibold text-secondary mb-1">
                            Lớp học *
                          </label>
                          <select
                            className="form-select form-select-sm rounded-1"
                            value={form.classId}
                            onChange={(e) => setForm({ ...form, classId: e.target.value })}
                            required
                          >
                            <option value="">-- Chọn lớp học --</option>
                            {classes.map((c) => (
                              <option key={c.classId} value={c.classId}>
                                {c.className} ({c.grade}) - {c.classId}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="mb-2">
                        <label className="form-label small fw-semibold text-secondary mb-1">
                          Tiêu đề hóa đơn *
                        </label>
                        <input
                          type="text"
                          className="form-control form-control-sm rounded-1"
                          placeholder="VD: Học phí tháng 12/2026"
                          value={form.title}
                          onChange={(e) => setForm({ ...form, title: e.target.value })}
                          required
                        />
                      </div>

                      <div className="row g-2 mb-2">
                        <div className="col-6">
                          <label className="form-label small fw-semibold text-secondary mb-1">
                            Số tiền (VNĐ) *
                          </label>
                          <input
                            type="number"
                            min="1000"
                            step="1000"
                            className="form-control form-control-sm rounded-1"
                            placeholder="1500000"
                            value={form.amount}
                            onChange={(e) => setForm({ ...form, amount: e.target.value })}
                            required
                          />
                        </div>
                        <div className="col-6">
                          <label className="form-label small fw-semibold text-secondary mb-1">
                            Hạn thanh toán *
                          </label>
                          <input
                            type="date"
                            className="form-control form-control-sm rounded-1"
                            value={form.dueDate}
                            onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                            required
                          />
                        </div>
                      </div>

                      <div className="mb-2">
                        <label className="form-label small fw-semibold text-secondary mb-1">
                          Mô tả thêm
                        </label>
                        <input
                          type="text"
                          className="form-control form-control-sm rounded-1"
                          placeholder="Ghi chú khoản thu (tùy chọn)"
                          value={form.description}
                          onChange={(e) => setForm({ ...form, description: e.target.value })}
                        />
                      </div>

                      <hr className="my-2" />
                      <div className="small fw-bold text-dark mb-2">
                        Tài khoản ngân hàng nhận tiền (tạo mã VietQR)
                      </div>

                      <div className="mb-2">
                        <label className="form-label small fw-semibold text-secondary mb-1">
                          Ngân hàng *
                        </label>
                        <select
                          className="form-select form-select-sm rounded-1"
                          value={form.bankCode}
                          onChange={(e) => setForm({ ...form, bankCode: e.target.value })}
                          required
                        >
                          {VIET_BANKS.map((b) => (
                            <option key={b.code} value={b.code}>
                              {b.code} - {b.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="row g-2">
                        <div className="col-6">
                          <label className="form-label small fw-semibold text-secondary mb-1">
                            Số tài khoản *
                          </label>
                          <input
                            type="text"
                            className="form-control form-control-sm rounded-1"
                            placeholder="VD: 0123456789"
                            value={form.bankAccountNo}
                            onChange={(e) => setForm({ ...form, bankAccountNo: e.target.value })}
                            required
                          />
                        </div>
                        <div className="col-6">
                          <label className="form-label small fw-semibold text-secondary mb-1">
                            Tên chủ tài khoản *
                          </label>
                          <input
                            type="text"
                            className="form-control form-control-sm rounded-1"
                            placeholder="VD: NGUYEN VAN A"
                            value={form.bankAccountName}
                            onChange={(e) => setForm({ ...form, bankAccountName: e.target.value })}
                            required
                          />
                        </div>
                      </div>
                    </div>

                    {/* Cột phải: Xem trước mã QR */}
                    <div className="col-12 col-md-5 text-center">
                      <div className="border rounded-1 p-3 bg-light h-100 d-flex flex-column justify-content-center align-items-center">
                        <div className="small fw-semibold text-dark mb-2">Xem trước mã VietQR</div>
                        {previewQrUrl ? (
                          <img
                            src={previewQrUrl}
                            alt="Preview VietQR"
                            className="img-fluid rounded-1 border bg-white p-1"
                            style={{ maxHeight: '280px' }}
                          />
                        ) : (
                          <div className="p-4 border rounded-1 bg-white text-muted small">
                            Nhập ngân hàng & số tài khoản để xem trước mã QR.
                          </div>
                        )}
                        <div className="text-muted mt-2" style={{ fontSize: '11px' }}>
                          Nội dung chuyển khoản sẽ tự động gắn mã hóa đơn + mã học sinh khi tạo.
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="modal-footer py-2 px-3 bg-light">
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm rounded-1"
                    onClick={() => setShowCreateModal(false)}
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={creating}
                    className="btn btn-dark btn-sm rounded-1 px-3 fw-semibold"
                  >
                    {creating ? 'Đang tạo...' : 'Tạo hóa đơn & Sinh mã QR'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Modal xem nhanh QR của hóa đơn */}
      {qrInvoice && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}
          onClick={() => setQrInvoice(null)}
        >
          <div
            className="modal-dialog modal-dialog-centered"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-content rounded-1 border">
              <div className="modal-header py-2 px-3 bg-light">
                <h6 className="modal-title fw-bold text-dark mb-0">
                  Mã VietQR — {qrInvoice.invoiceCode}
                </h6>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setQrInvoice(null)}
                />
              </div>
              <div className="modal-body p-3 text-center">
                <img
                  src={qrInvoice.qrUrl}
                  alt={qrInvoice.invoiceCode}
                  className="img-fluid rounded-1 border p-1 mb-2"
                  style={{ maxHeight: '320px' }}
                />
                <div className="small text-start border rounded-1 p-2 bg-light">
                  <div>
                    <strong>Học sinh:</strong> {qrInvoice.student?.studentName} ({qrInvoice.studentId})
                  </div>
                  <div>
                    <strong>Ngân hàng:</strong> {getBankLabel(qrInvoice.bankCode)} —{' '}
                    <code>{qrInvoice.bankAccountNo}</code> ({qrInvoice.bankAccountName})
                  </div>
                  <div>
                    <strong>Số tiền:</strong>{' '}
                    <span className="text-danger fw-bold">{formatVnd(qrInvoice.amount)}</span>
                  </div>
                  <div>
                    <strong>Nội dung CK:</strong> <code>{qrInvoice.transferContent}</code>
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

export default InvoiceManagementView;
