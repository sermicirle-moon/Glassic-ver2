import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import axios from 'axios';

const formatDateVN = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('vi-VN');
};

const AdminManagementView = ({ currentUser }) => {
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [notice, setNotice] = useState(null);

  // State riêng cho đặt lại mật khẩu của 1 ADMIN phụ
  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState(null);

  const [deletingId, setDeletingId] = useState(null);

  const fetchAdmins = async () => {
    try {
      setLoading(true);
      const { data } = await axios.get('/api/users/admins');
      setAdmins(data || []);
    } catch (err) {
      setNotice({
        type: 'danger',
        text: err.response?.data?.errors?.[0]?.message || 'Không thể tải danh sách quản trị viên.'
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdmins();
  }, []);

  const handleOpenReset = (admin) => {
    setResetTarget(admin);
    setNewPassword('');
    setConfirmPassword('');
    setResetError(null);
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetError(null);

    if (newPassword.trim().length < 6) {
      setResetError('Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setResetError('Mật khẩu xác nhận không khớp.');
      return;
    }

    setResetting(true);
    try {
      const { data } = await axios.put(
        `/api/users/admins/${encodeURIComponent(resetTarget.userId)}/reset-password`,
        { newPassword }
      );
      setNotice({
        type: 'success',
        text: data?.message || `Đã đặt lại mật khẩu cho quản trị viên ${resetTarget.username}.`
      });
      setResetTarget(null);
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setResetError(
        err.response?.data?.errors?.[0]?.message ||
          err.response?.data?.message ||
          'Không thể đặt lại mật khẩu.'
      );
    } finally {
      setResetting(false);
    }
  };

  const handleDelete = async (admin) => {
    const confirmed = window.confirm(
      `Xác nhận xóa tài khoản quản trị viên ${admin.username} [${admin.userId}]? Hành động này không thể hoàn tác.`
    );
    if (!confirmed) return;

    setNotice(null);
    setDeletingId(admin.userId);
    try {
      const { data } = await axios.delete(`/api/users/admins/${encodeURIComponent(admin.userId)}`);
      setNotice({
        type: 'success',
        text: data?.message || `Đã xóa tài khoản quản trị viên ${admin.username}.`
      });
      if (resetTarget?.userId === admin.userId) {
        setResetTarget(null);
      }
      await fetchAdmins();
    } catch (err) {
      setNotice({
        type: 'danger',
        text:
          err.response?.data?.errors?.[0]?.message ||
          err.response?.data?.message ||
          'Không thể xóa tài khoản quản trị viên này.'
      });
    } finally {
      setDeletingId(null);
    }
  };

  const filteredAdmins = admins.filter((a) => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return true;
    return (
      a.username?.toLowerCase().includes(term) ||
      a.userId?.toLowerCase().includes(term) ||
      a.email?.toLowerCase().includes(term)
    );
  });

  return (
    <div className="d-flex flex-column gap-3">
      {/* Header */}
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2 pb-2 border-bottom">
        <div>
          <h5 className="fw-bold text-dark mb-0">Quản Lý Quản Trị Viên</h5>
          <small className="text-secondary">
            Phân quyền quản trị 2 cấp (SUPER_ADMIN / ADMIN) — chỉ Quản trị viên tối cao mới có quyền cấp và thu hồi tài khoản quản trị
          </small>
        </div>
        <div className="d-flex gap-2">
          <button
            type="button"
            onClick={fetchAdmins}
            className="btn btn-outline-secondary btn-sm rounded-1 px-3"
          >
            Làm mới
          </button>
          <Link
            href="/admin/admins/new"
            className="btn btn-dark btn-sm rounded-1 px-3 fw-semibold"
          >
            + Thêm quản trị viên
          </Link>
        </div>
      </div>

      {/* Inline Notice */}
      {notice && (
        <div
          className={`alert alert-${notice.type} rounded-1 border py-2 px-3 small mb-0 d-flex justify-content-between align-items-center`}
          role="alert"
        >
          <span>{notice.text}</span>
          <button
            type="button"
            className="btn-close btn-close-sm"
            aria-label="Đóng"
            onClick={() => setNotice(null)}
          />
        </div>
      )}

      {/* Independent Reset Password Card */}
      {resetTarget && (
        <div className="card border border-dark rounded-1 bg-white">
          <div className="px-3 py-2 border-bottom bg-light d-flex justify-content-between align-items-center">
            <span className="fw-bold text-dark small text-uppercase" style={{ letterSpacing: '0.4px' }}>
              Đặt Lại Mật Khẩu Quản Trị Viên: {resetTarget.username} ({resetTarget.userId})
            </span>
            <button
              type="button"
              onClick={() => {
                setResetTarget(null);
                setResetError(null);
              }}
              className="btn btn-outline-secondary btn-sm rounded-1 py-0 px-2"
              style={{ fontSize: '12px' }}
            >
              Đóng
            </button>
          </div>
          <form onSubmit={handleResetSubmit} className="card-body p-3">
            {resetError && (
              <div className="alert alert-danger rounded-1 border py-2 px-3 small mb-3">
                {resetError}
              </div>
            )}
            <div className="row g-3 align-items-end">
              <div className="col-md-5">
                <label className="form-label small fw-semibold text-secondary mb-1">
                  Mật khẩu mới <span className="text-danger">*</span>
                </label>
                <input
                  required
                  minLength={6}
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Tối thiểu 6 ký tự"
                  className="form-control form-control-sm rounded-1"
                />
              </div>
              <div className="col-md-5">
                <label className="form-label small fw-semibold text-secondary mb-1">
                  Xác nhận mật khẩu mới <span className="text-danger">*</span>
                </label>
                <input
                  required
                  minLength={6}
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu mới"
                  className="form-control form-control-sm rounded-1"
                />
              </div>
              <div className="col-md-2">
                <button
                  type="submit"
                  disabled={resetting}
                  className="btn btn-dark btn-sm rounded-1 w-100 fw-semibold"
                >
                  {resetting ? 'Đang lưu...' : 'Xác nhận'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Search */}
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
        <input
          type="text"
          className="form-control form-control-sm rounded-1"
          style={{ width: '320px' }}
          placeholder="Tìm theo UserID, tên tài khoản, email..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <small className="text-secondary">
          Tổng cộng: <strong>{filteredAdmins.length}</strong> tài khoản quản trị
        </small>
      </div>

      {/* Table */}
      <div className="card border rounded-1 overflow-hidden bg-white">
        <div className="table-responsive">
          <table className="table table-sm table-hover align-middle mb-0" style={{ fontSize: '13.5px' }}>
            <thead className="table-light">
              <tr className="text-secondary" style={{ fontSize: '12px' }}>
                <th className="py-2 ps-3">TÊN ĐĂNG NHẬP</th>
                <th className="py-2">EMAIL</th>
                <th className="py-2">PHƯƠNG THỨC</th>
                <th className="py-2">CẤP QUYỀN</th>
                <th className="py-2">NGÀY TẠO</th>
                <th className="py-2 text-end pe-3">THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" className="text-center py-4 text-muted">
                    Đang tải danh sách quản trị viên...
                  </td>
                </tr>
              ) : filteredAdmins.length === 0 ? (
                <tr>
                  <td colSpan="6" className="text-center py-4 text-muted">
                    Không tìm thấy tài khoản quản trị phù hợp.
                  </td>
                </tr>
              ) : (
                filteredAdmins.map((a) => {
                  const isSuper = a.role === 'SUPER_ADMIN';
                  const isSelf = a.userId === currentUser?.userId;

                  return (
                    <tr key={a.userId}>
                      <td className="ps-3 fw-semibold text-dark">
                        {a.username}
                        {isSelf && (
                          <span className="badge text-bg-light border text-secondary rounded-1 fw-normal ms-2" style={{ fontSize: '11px' }}>
                            Bạn
                          </span>
                        )}
                      </td>
                      <td className="text-secondary">{a.email || 'Chưa thiết lập'}</td>
                      <td>
                        <span className="badge text-bg-light border text-secondary rounded-1 fw-normal">
                          {a.hasPassword === false
                            ? 'Chỉ Google'
                            : a.googleLinked
                            ? 'Mật khẩu + Google'
                            : a.email
                            ? 'Mật khẩu / Google'
                            : 'Mật khẩu'}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`badge rounded-1 fw-normal border ${
                            isSuper
                              ? 'text-bg-dark border-dark'
                              : 'text-bg-light text-dark'
                          }`}
                        >
                          {a.role}
                        </span>
                      </td>
                      <td className="text-secondary small">{formatDateVN(a.createdAt)}</td>
                      <td className="text-end pe-3">
                        {isSuper ? (
                          <span className="text-secondary small">Tài khoản gốc</span>
                        ) : (
                          <div className="d-flex gap-1 justify-content-end">
                            <button
                              type="button"
                              onClick={() => handleOpenReset(a)}
                              className="btn btn-outline-dark btn-sm rounded-1 py-0 px-2"
                              style={{ fontSize: '12px' }}
                            >
                              Đặt lại MK
                            </button>
                            <button
                              type="button"
                              disabled={isSelf || deletingId === a.userId}
                              onClick={() => handleDelete(a)}
                              className="btn btn-outline-danger btn-sm rounded-1 py-0 px-2"
                              style={{ fontSize: '12px' }}
                            >
                              {deletingId === a.userId ? 'Đang xóa...' : 'Xóa'}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AdminManagementView;
