import React, { useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { isSuperAdmin } from '../../../utils/roles';

const CreateAdminPage = ({ currentUser }) => {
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
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessages([]);

    if (formData.password.trim().length < 6) {
      setErrorMessages(['Mật khẩu khởi tạo phải có ít nhất 6 ký tự.']);
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setErrorMessages(['Mật khẩu xác nhận không khớp.']);
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await axios.post('/api/users/admins', {
        username: formData.username.trim(),
        email: formData.email.trim() || undefined,
        password: formData.password
      });
      setCreatedAdmin(data);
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
            <strong>Tên tài khoản:</strong> {createdAdmin.username}
          </div>
          <div className="small mb-1">
            <strong>Mã đăng nhập (UserID):</strong>{' '}
            <code className="text-dark bg-white px-2 py-0.5 border rounded-1 fw-bold">
              {createdAdmin.userId}
            </code>
          </div>
          {createdAdmin.email && (
            <div className="small mb-1">
              <strong>Email:</strong> {createdAdmin.email}
            </div>
          )}
          <div className="small mb-3">
            <strong>Vai trò được cấp:</strong>{' '}
            <span className="badge text-bg-light border text-dark rounded-1 fw-normal">
              {createdAdmin.role}
            </span>
          </div>
          <div className="small text-secondary mb-3">
            Vui lòng gửi mã UserID (<strong>{createdAdmin.userId}</strong>) và mật khẩu khởi tạo cho quản trị viên mới để đăng nhập tại màn hình Đăng nhập (chọn vai trò Quản trị viên).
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
          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label small fw-semibold text-secondary mb-1">
                Tên tài khoản (Username) <span className="text-danger">*</span>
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
                Độ dài từ 3 đến 30 ký tự. Hệ thống tự động sinh mã UserID duy nhất.
              </div>
            </div>

            <div className="col-md-6">
              <label className="form-label small fw-semibold text-secondary mb-1">
                Email công vụ <span className="text-muted fw-normal">(Tùy chọn)</span>
              </label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="giaovu@glassic.edu.vn"
                className="form-control form-control-sm rounded-1"
              />
              <div className="text-secondary mt-1" style={{ fontSize: '11.5px' }}>
                Dùng cho khôi phục mật khẩu và liên kết Google sau này.
              </div>
            </div>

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
