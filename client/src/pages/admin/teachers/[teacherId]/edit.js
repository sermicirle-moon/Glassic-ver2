import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import axios from 'axios';
import { isAdminRole } from '../../../../utils/roles';

const EditTeacherPage = ({ currentUser }) => {
  const router = useRouter();
  const { teacherId } = router.query;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessages, setErrorMessages] = useState([]);

  const [accountMeta, setAccountMeta] = useState({
    teacherId: '',
    userId: '',
    username: ''
  });

  const [formData, setFormData] = useState({
    teacherName: '',
    email: '',
    phoneNumber: '',
    dateOfBirth: '',
    gender: 'Nam',
    address: ''
  });

  useEffect(() => {
    if (!router.isReady || !teacherId) return;

    const loadTeacher = async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const { data } = await axios.get(`/api/users/teachers/${encodeURIComponent(teacherId)}`);
        setAccountMeta({
          teacherId: data.teacherId,
          userId: data.userId,
          username: data.username || ''
        });
        setFormData({
          teacherName: data.teacherName || '',
          email: data.email || '',
          phoneNumber: data.phoneNumber || '',
          dateOfBirth: data.dateOfBirth || '',
          gender: data.gender || 'Nam',
          address: data.address || ''
        });
      } catch (err) {
        setLoadError(
          err.response?.status === 404
            ? `Không tìm thấy hồ sơ giáo viên mã [${teacherId}].`
            : err.response?.data?.errors?.[0]?.message || 'Không thể tải hồ sơ giáo viên.'
        );
      } finally {
        setLoading(false);
      }
    };

    loadTeacher();
  }, [router.isReady, teacherId]);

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

  const encodedId = teacherId ? encodeURIComponent(teacherId) : '';

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessages([]);
    setSubmitting(true);

    try {
      await axios.put(`/api/users/teachers/${encodedId}`, {
        teacherName: formData.teacherName.trim(),
        email: formData.email.trim(),
        phoneNumber: formData.phoneNumber.trim(),
        dateOfBirth: formData.dateOfBirth,
        gender: formData.gender,
        address: formData.address.trim()
      });
      router.push(`/admin/teachers/${encodedId}?updated=1`);
    } catch (err) {
      const apiErrors = err.response?.data?.errors;
      if (Array.isArray(apiErrors) && apiErrors.length > 0) {
        setErrorMessages(apiErrors.map((item) => item.message));
      } else {
        setErrorMessages([err.response?.data?.message || 'Không thể cập nhật thông tin giáo viên.']);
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
            {encodedId ? (
              <Link href={`/admin/teachers/${encodedId}`} className="text-secondary text-decoration-none font-monospace">
                {teacherId}
              </Link>
            ) : (
              <span>...</span>
            )}
            <span className="mx-1">/</span>
            <span className="text-dark fw-semibold">Chỉnh sửa</span>
          </div>
          <h4 className="fw-bold text-dark mb-0">
            Chỉnh Sửa Hồ Sơ Giáo Viên {accountMeta.teacherId ? `[${accountMeta.teacherId}]` : ''}
          </h4>
        </div>

        <div className="d-flex gap-2">
          {encodedId && (
            <Link href={`/admin/teachers/${encodedId}`} className="btn btn-outline-secondary btn-sm rounded-1 px-3">
              Về trang chi tiết
            </Link>
          )}
          <Link href="/?tab=teachers" className="btn btn-outline-secondary btn-sm rounded-1 px-3">
            Danh sách
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="card border rounded-1 bg-white p-5 text-center text-secondary small">
          Đang tải dữ liệu giáo viên...
        </div>
      ) : loadError ? (
        <div className="card border rounded-1 bg-white p-4">
          <div className="alert alert-danger rounded-1 border small mb-3">{loadError}</div>
          <Link href="/?tab=teachers" className="btn btn-dark btn-sm rounded-1 px-3">
            Quay lại danh sách
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="d-flex flex-column gap-4">
          {errorMessages.length > 0 && (
            <div className="alert alert-danger rounded-1 border py-2 px-3 small mb-0" role="alert">
              <div className="fw-semibold mb-1">Không thể cập nhật hồ sơ:</div>
              <ul className="mb-0 ps-3">
                {errorMessages.map((msg, idx) => (
                  <li key={idx}>{msg}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Thông tin định danh cố định */}
          <div className="card border rounded-1 bg-white">
            <div className="px-3 py-2 border-bottom bg-light d-flex justify-content-between align-items-center">
              <span className="fw-semibold text-dark small text-uppercase" style={{ letterSpacing: '0.4px' }}>
                Thông tin định danh (Chỉ đọc)
              </span>
              <Link
                href={`/admin/teachers/${encodedId}`}
                className="small text-secondary text-decoration-none"
              >
                Cần đặt lại mật khẩu? Thực hiện tại trang Chi tiết →
              </Link>
            </div>
            <div className="card-body p-3">
              <div className="row g-3">
                <div className="col-md-4">
                  <label className="form-label small text-secondary mb-1">Mã Giáo viên</label>
                  <input
                    disabled
                    value={accountMeta.teacherId}
                    className="form-control form-control-sm rounded-1 font-monospace bg-light"
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label small text-secondary mb-1">Tên đăng nhập</label>
                  <input
                    disabled
                    value={accountMeta.username}
                    className="form-control form-control-sm rounded-1 font-monospace bg-light"
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label small text-secondary mb-1">Mã tài khoản (UserID)</label>
                  <input
                    disabled
                    value={accountMeta.userId}
                    className="form-control form-control-sm rounded-1 font-monospace bg-light"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Thông tin hồ sơ cá nhân */}
          <div className="card border rounded-1 bg-white">
            <div className="px-3 py-2 border-bottom bg-light">
              <span className="fw-semibold text-dark small text-uppercase" style={{ letterSpacing: '0.4px' }}>
                Thông tin hồ sơ cá nhân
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
                    className="form-control form-control-sm rounded-1"
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label small fw-semibold text-secondary mb-1">
                    Email công vụ <span className="text-danger">*</span>
                  </label>
                  <input
                    required
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    className="form-control form-control-sm rounded-1"
                  />
                </div>

                <div className="col-md-4">
                  <label className="form-label small fw-semibold text-secondary mb-1">
                    Số điện thoại <span className="text-danger">*</span>
                  </label>
                  <input
                    required
                    name="phoneNumber"
                    value={formData.phoneNumber}
                    onChange={handleChange}
                    className="form-control form-control-sm rounded-1"
                  />
                </div>

                <div className="col-md-4">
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

                <div className="col-md-4">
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
                    className="form-control form-control-sm rounded-1"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="d-flex justify-content-end gap-2">
            <Link
              href={`/admin/teachers/${encodedId}`}
              className="btn btn-outline-secondary btn-sm rounded-1 px-4"
            >
              Hủy
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="btn btn-dark btn-sm rounded-1 px-4 fw-semibold"
            >
              {submitting ? 'Đang cập nhật...' : 'Lưu Thay Đổi'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default EditTeacherPage;
