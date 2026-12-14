import React, { useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { isSuperAdmin } from '../../../utils/roles';
import { USERNAME_PATTERN, suggestUsernameFromEmail } from '../../../utils/username-helper';

const CreateAdminPage = ({ currentUser }) => {
  const [authMode, setAuthMode] = useState('PASSWORD'); // PASSWORD | GOOGLE
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMessages, setErrorMessages] = useState([]);
  const [createdAdmin, setCreatedAdmin] = useState(null);

  if (!currentUser || !isSuperAdmin(currentUser.role)) {
    return (
      <div className="container py-5" style={{ maxWidth: '640px' }}>
        <div className="card border rounded-1 p-4 bg-white text-center">
          <h5 className="fw-bold text-dark mb-2">Truy cập bị từ chối</h5>
          <p className="text-secondary small mb-3">
            Chức năng tạo tài khoản Quản trị viên chỉ dành riêng cho Quản trị viên tối cao (SUPER_ADMIN).
          </p>
          <div>
            <Link href="/" className="btn btn-dark btn-sm rounded-1 px-3">
              Quay lại Trang Chủ
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'username') {
      setUsernameTouched(value.trim().length > 0);
      setFormData((prev) => ({ ...prev, username: value }));
      return;
    }

    if (name === 'email') {
      setFormData((prev) => {
        const next = { ...prev, email: value };
        if (!usernameTouched) {
          const suggested = suggestUsernameFromEmail(value);
          if (suggested) next.username = suggested;
        }
        return next;
      });
      return;
    }

    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessages([]);

    if (!USERNAME_PATTERN.test(formData.username.trim())) {
      setErrorMessages([
        'Tên đăng nhập chỉ được chứa chữ cái, số, dấu chấm (.), gạch dưới (_) hoặc gạch nối (-), độ dài 3-30 ký tự.'
      ]);
      return;
    }

    if (authMode === 'GOOGLE' && !formData.email.trim()) {
      setErrorMessages(['Vui lòng nhập Email Google cho tài khoản chỉ đăng nhập bằng Google.']);
      return;
    }

    if (authMode === 'PASSWORD') {
      if (formData.password.trim().length < 6) {
        setErrorMessages(['Mật khẩu khởi tạo phải có ít nhất 6 ký tự.']);
        return;
      }

      if (formData.password !== formData.confirmPassword) {
        setErrorMessages(['Mật khẩu xác nhận không khớp.']);
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload = {
        authMode,
        username: formData.username.trim(),
        email: formData.email.trim() || undefined,
        ...(authMode === 'PASSWORD' ? { password: formData.password } : {})
      };

      const { data } = await axios.post('/api/users/admins', payload);
      setCreatedAdmin(data);
      setUsernameTouched(false);
      setFormData({
        username: '',
        email: '',
        password: '',
        confirmPassword: ''
      });
    } catch (err) {
      const apiErrors = err.response?.data?.errors;
      if (Array.isArray(apiErrors) && apiErrors.length > 0) {
        setErrorMessages(apiErrors.map((item) => item.message));
      } else {
        setErrorMessages([err.response?.data?.message || 'Không thể tạo quản trị viên mới.']);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-4" style={{ maxWidth: '760px' }}>
      {/* Header & Breadcrumb */}
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2 pb-3 mb-4 border-bottom">
        <div>
          <div className="small text-secondary mb-1">
            <Link href="/?tab=admins" className="text-secondary text-decoration-none">
              Quản lý quản trị viên
            </Link>
            <span className="mx-1">/</span>
            <span className="text-dark fw-semibold">Thêm mới</span>
          </div>
          <h4 className="fw-bold text-dark mb-0">Cấp Tài Khoản Quản Trị Viên (ADMIN)</h4>
        </div>
        <Link href="/?tab=admins" className="btn btn-outline-secondary btn-sm rounded-1 px-3">
          Quay lại danh sách
        </Link>
      </div>

      {/* Kết quả sau khi tạo thành công */}
      {createdAdmin && (
        <div className="alert alert-success rounded-1 border p-3 mb-4">
          <div className="fw-bold mb-2">Đã tạo tài khoản Quản trị viên thành công</div>
          <div className="small mb-1">
            <strong>Tên đăng nhập:</strong>{' '}
            <code className="text-dark bg-white px-2 py-0.5 border rounded-1 fw-bold">
              {createdAdmin.username}
            </code>
          </div>
          {createdAdmin.email && (
            <div className="small mb-1">
              <strong>Email:</strong> {createdAdmin.email}
            </div>
          )}
          <div className="small mb-2">
            <strong>Phương thức đăng nhập:</strong>{' '}
            <span className="badge text-bg-light border text-dark rounded-1 fw-normal">
              {createdAdmin.authMode === 'GOOGLE'
                ? 'Chỉ đăng nhập bằng Google'
                : createdAdmin.email
                ? 'Mật khẩu hoặc Google'
                : 'Mật khẩu'}
            </span>
          </div>
          <div className="small text-secondary mb-3">
            {createdAdmin.authMode === 'GOOGLE'
              ? `Quản trị viên có thể bấm "Đăng nhập bằng Google" bằng tài khoản ${createdAdmin.email} để truy cập ngay.`
              : `Quản trị viên có thể đăng nhập bằng tên tài khoản "${createdAdmin.username}"${
                  createdAdmin.email ? ` hoặc email "${createdAdmin.email}"` : ''
                } cùng mật khẩu vừa khởi tạo.`}
          </div>
          <div className="d-flex gap-2">
            <Link href="/?tab=admins" className="btn btn-dark btn-sm rounded-1 px-3">
              Về danh sách quản trị viên
            </Link>
            <button
              type="button"
              onClick={() => setCreatedAdmin(null)}
              className="btn btn-outline-secondary btn-sm rounded-1 px-3"
            >
              + Cấp thêm tài khoản khác
            </button>
          </div>
        </div>
      )}

      {errorMessages.length > 0 && (
        <div className="alert alert-danger rounded-1 border py-2 px-3 small mb-4" role="alert">
          <div className="fw-semibold mb-1">Không thể tạo tài khoản:</div>
          <ul className="mb-0 ps-3">
            {errorMessages.map((msg, idx) => (
              <li key={idx}>{msg}</li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={handleSubmit} className="card border rounded-1 bg-white">
        <div className="px-3 py-2 border-bottom bg-light">
          <span className="fw-semibold text-dark small text-uppercase" style={{ letterSpacing: '0.4px' }}>
            Thông tin tài khoản Quản trị viên mới
          </span>
        </div>
        <div className="card-body p-3">
          {/* Chọn chế độ xác thực */}
          <div className="mb-3">
            <label className="form-label small fw-semibold text-secondary mb-2 d-block">
              Phương thức đăng nhập
            </label>
            <div className="btn-group btn-group-sm w-100" role="group">
              <button
                type="button"
                onClick={() => setAuthMode('PASSWORD')}
                className={`btn rounded-1 ${
                  authMode === 'PASSWORD' ? 'btn-dark fw-semibold' : 'btn-outline-secondary'
                }`}
              >
                Mật khẩu (dùng kèm Google qua Email)
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('GOOGLE')}
                className={`btn rounded-1 ${
                  authMode === 'GOOGLE' ? 'btn-dark fw-semibold' : 'btn-outline-secondary'
                }`}
              >
                Chỉ dùng Google Auth (không cần mật khẩu)
              </button>
            </div>
          </div>

          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label small fw-semibold text-secondary mb-1">
                Email {authMode === 'GOOGLE' ? <span className="text-danger">*</span> : <span className="text-muted fw-normal">(Khuyên nhập)</span>}
              </label>
              <input
                required={authMode === 'GOOGLE'}
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="giaovu@gmail.com"
                className="form-control form-control-sm rounded-1"
              />
              <div className="text-secondary mt-1" style={{ fontSize: '11.5px' }}>
                {authMode === 'GOOGLE'
                  ? 'Email Google dùng để đăng nhập 1 chạm và khôi phục mật khẩu.'
                  : 'Dùng cho đăng nhập Google và gửi mã OTP khi quên mật khẩu.'}
              </div>
            </div>

            <div className="col-md-6">
              <label className="form-label small fw-semibold text-secondary mb-1">
                Tên đăng nhập (Username) <span className="text-danger">*</span>
              </label>
              <input
                required
                minLength={3}
                maxLength={30}
                name="username"
                autoComplete="off"
                value={formData.username}
                onChange={handleChange}
                placeholder="VD: giaovu_k10"
                className="form-control form-control-sm rounded-1"
              />
              <div className="text-secondary mt-1" style={{ fontSize: '11.5px' }}>
                Tự gợi ý theo email (3-30 ký tự, không chứa @ hoặc dấu cách).
              </div>
            </div>

            {authMode === 'PASSWORD' && (
              <>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold text-secondary mb-1">
                    Mật khẩu khởi tạo <span className="text-danger">*</span>
                  </label>
                  <input
                    required
                    minLength={6}
                    type="password"
                    name="password"
                    autoComplete="new-password"
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="Tối thiểu 6 ký tự"
                    className="form-control form-control-sm rounded-1"
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label small fw-semibold text-secondary mb-1">
                    Xác nhận mật khẩu <span className="text-danger">*</span>
                  </label>
                  <input
                    required
                    minLength={6}
                    type="password"
                    name="confirmPassword"
                    autoComplete="new-password"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    placeholder="Nhập lại mật khẩu khởi tạo"
                    className="form-control form-control-sm rounded-1"
                  />
                </div>
              </>
            )}
          </div>

          <div className="mt-3 p-2 border rounded-1 bg-light small text-secondary">
            Tài khoản tạo mới được gán vai trò <strong className="text-dark">ADMIN</strong>: có toàn quyền quản lý Lớp học, Lịch học, Giáo viên và Học sinh, nhưng không thể tạo hoặc xóa tài khoản Quản trị viên khác.
          </div>

          <div className="d-flex justify-content-end gap-2 mt-4 pt-3 border-top">
            <Link href="/?tab=admins" className="btn btn-outline-secondary btn-sm rounded-1 px-4">
              Hủy
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="btn btn-dark btn-sm rounded-1 px-4 fw-semibold"
            >
              {submitting ? 'Đang khởi tạo...' : 'Tạo Tài Khoản ADMIN'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default CreateAdminPage;
