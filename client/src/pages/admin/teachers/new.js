import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import axios from 'axios';
import { isAdminRole } from '../../../utils/roles';
import { USERNAME_PATTERN, suggestUsernameFromEmail } from '../../../utils/username-helper';

const CreateTeacherPage = ({ currentUser }) => {
  const router = useRouter();
  const [authMode, setAuthMode] = useState('PASSWORD'); // PASSWORD | GOOGLE
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [formData, setFormData] = useState({
    teacherId: '',
    username: '',
    password: '',
    confirmPassword: '',
    teacherName: '',
    email: '',
    phoneNumber: '',
    dateOfBirth: '',
    gender: 'Nam',
    address: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMessages, setErrorMessages] = useState([]);

  if (!currentUser || !isAdminRole(currentUser.role)) {
    return (
      <div className="container py-5" style={{ maxWidth: '640px' }}>
        <div className="card border rounded-1 p-4 bg-white text-center">
          <h5 className="fw-bold text-dark mb-2">Truy cập bị từ chối</h5>
          <p className="text-secondary small mb-3">
            Trang này chỉ dành riêng cho Quản trị viên (Admin).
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

    if (authMode === 'PASSWORD') {
      if (formData.password.trim().length < 6) {
        setErrorMessages(['Mật khẩu khởi tạo phải có ít nhất 6 ký tự.']);
        return;
      }

      if (formData.password !== formData.confirmPassword) {
        setErrorMessages(['Mật khẩu xác nhận không khớp với mật khẩu khởi tạo.']);
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload = {
        authMode,
        teacherId: formData.teacherId.trim(),
        username: formData.username.trim(),
        ...(authMode === 'PASSWORD' ? { password: formData.password } : {}),
        teacherName: formData.teacherName.trim(),
        email: formData.email.trim(),
        phoneNumber: formData.phoneNumber.trim(),
        dateOfBirth: formData.dateOfBirth,
        gender: formData.gender,
        address: formData.address.trim()
      };

      const { data } = await axios.post('/api/users/createTeacher', payload);
      const createdId = data?.teacher?.teacherId || payload.teacherId;
      router.push(`/admin/teachers/${encodeURIComponent(createdId)}?created=1`);
    } catch (err) {
      const apiErrors = err.response?.data?.errors;
      if (Array.isArray(apiErrors) && apiErrors.length > 0) {
        setErrorMessages(apiErrors.map((item) => item.message));
      } else {
        setErrorMessages([err.response?.data?.message || 'Không thể tạo giáo viên, vui lòng thử lại.']);
      }
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-4" style={{ maxWidth: '920px' }}>
      {/* Header & Breadcrumb */}
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2 pb-3 mb-4 border-bottom">
        <div>
          <div className="small text-secondary mb-1">
            <Link href="/?tab=teachers" className="text-secondary text-decoration-none">
              Quản lý giáo viên
            </Link>
            <span className="mx-1">/</span>
            <span className="text-dark fw-semibold">Thêm mới</span>
          </div>
          <h4 className="fw-bold text-dark mb-0">Thêm Hồ Sơ Giáo Viên Mới</h4>
        </div>
        <Link href="/?tab=teachers" className="btn btn-outline-secondary btn-sm rounded-1 px-3">
          Quay lại danh sách
        </Link>
      </div>

      {errorMessages.length > 0 && (
        <div className="alert alert-danger rounded-1 border py-2 px-3 small mb-4" role="alert">
          <div className="fw-semibold mb-1">Không thể lưu hồ sơ:</div>
          <ul className="mb-0 ps-3">
            {errorMessages.map((msg, idx) => (
              <li key={idx}>{msg}</li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={handleSubmit} className="d-flex flex-column gap-4">
        {/* Khối 1: Thông tin tài khoản */}
        <div className="card border rounded-1 bg-white">
          <div className="px-3 py-2 border-bottom bg-light">
            <span className="fw-semibold text-dark small text-uppercase" style={{ letterSpacing: '0.4px' }}>
              1. Tài khoản đăng nhập & Phương thức xác thực
            </span>
          </div>
          <div className="card-body p-3">
            <div className="mb-3">
              <label className="form-label small fw-semibold text-secondary mb-2 d-block">
                Phương thức đăng nhập của giáo viên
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
                  Chỉ dùng Google Auth (không cần đặt mật khẩu)
                </button>
              </div>
            </div>

            <div className="row g-3">
              <div className="col-md-4">
                <label className="form-label small fw-semibold text-secondary mb-1">
                  Mã Giáo viên (teacherId) <span className="text-danger">*</span>
                </label>
                <input
                  required
                  name="teacherId"
                  value={formData.teacherId}
                  onChange={handleChange}
                  placeholder="VD: GV001"
                  className="form-control form-control-sm rounded-1 font-monospace"
                />
                <div className="text-secondary mt-1" style={{ fontSize: '11.5px' }}>
                  Mã nghiệp vụ duy nhất (không đổi sau khi tạo).
                </div>
              </div>

              <div className="col-md-4">
                <label className="form-label small fw-semibold text-secondary mb-1">
                  Email (dùng cho Google & OTP) <span className="text-danger">*</span>
                </label>
                <input
                  required
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="mai.tt@gmail.com"
                  className="form-control form-control-sm rounded-1"
                />
                <div className="text-secondary mt-1" style={{ fontSize: '11.5px' }}>
                  Giáo viên bấm "Đăng nhập bằng Google" bằng đúng email này.
                </div>
              </div>

              <div className="col-md-4">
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
                  placeholder="VD: gv_tranthimai"
                  className="form-control form-control-sm rounded-1"
                />
                <div className="text-secondary mt-1" style={{ fontSize: '11.5px' }}>
                  Tự gợi ý từ email (3-30 ký tự, không có @ hoặc dấu cách).
                </div>
              </div>

              {authMode === 'PASSWORD' ? (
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
              ) : (
                <div className="col-12">
                  <div className="p-2 border rounded-1 bg-light small text-secondary">
                    Tài khoản sẽ không cần mật khẩu khởi tạo. Giáo viên đăng nhập trực tiếp bằng nút <strong className="text-dark">Đăng nhập bằng Google</strong> với email ở trên (hoặc tự tạo mật khẩu sau qua mục Quên mật khẩu).
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Khối 2: Hồ sơ cá nhân */}
        <div className="card border rounded-1 bg-white">
          <div className="px-3 py-2 border-bottom bg-light">
            <span className="fw-semibold text-dark small text-uppercase" style={{ letterSpacing: '0.4px' }}>
              2. Thông tin hồ sơ cá nhân
            </span>
          </div>
          <div className="card-body p-3">
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label small fw-semibold text-secondary mb-1">
                  Họ và Tên <span className="text-danger">*</span>
                </label>
                <input
                  required
                  name="teacherName"
                  value={formData.teacherName}
                  onChange={handleChange}
                  placeholder="VD: Trần Thị Mai"
                  className="form-control form-control-sm rounded-1"
                />
              </div>

              <div className="col-md-6">
                <label className="form-label small fw-semibold text-secondary mb-1">
                  Số điện thoại <span className="text-danger">*</span>
                </label>
                <input
                  required
                  name="phoneNumber"
                  value={formData.phoneNumber}
                  onChange={handleChange}
                  placeholder="0912345678"
                  className="form-control form-control-sm rounded-1"
                />
              </div>

              <div className="col-md-6">
                <label className="form-label small fw-semibold text-secondary mb-1">
                  Ngày sinh <span className="text-danger">*</span>
                </label>
                <input
                  required
                  type="date"
                  name="dateOfBirth"
                  value={formData.dateOfBirth}
                  onChange={handleChange}
                  className="form-control form-control-sm rounded-1"
                />
              </div>

              <div className="col-md-6">
                <label className="form-label small fw-semibold text-secondary mb-1">
                  Giới tính <span className="text-danger">*</span>
                </label>
                <select
                  name="gender"
                  value={formData.gender}
                  onChange={handleChange}
                  className="form-select form-select-sm rounded-1"
                >
                  <option value="Nam">Nam</option>
                  <option value="Nữ">Nữ</option>
                  <option value="Khác">Khác</option>
                </select>
              </div>

              <div className="col-12">
                <label className="form-label small fw-semibold text-secondary mb-1">
                  Địa chỉ liên hệ <span className="text-danger">*</span>
                </label>
                <input
                  required
                  name="address"
                  value={formData.address}
                  onChange={handleChange}
                  placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố"
                  className="form-control form-control-sm rounded-1"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="d-flex justify-content-end gap-2">
          <Link href="/?tab=teachers" className="btn btn-outline-secondary btn-sm rounded-1 px-4">
            Hủy
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="btn btn-dark btn-sm rounded-1 px-4 fw-semibold"
          >
            {submitting ? 'Đang khởi tạo...' : 'Lưu Hồ Sơ Giáo Viên'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CreateTeacherPage;
