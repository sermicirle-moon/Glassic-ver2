import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import axios from 'axios';
import useRequest from '../../hooks/use-request';
import { suggestUsernameFromEmail } from '../../utils/username-helper';

const StudentManagementView = () => {
  const router = useRouter();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [authMode, setAuthMode] = useState('PASSWORD');
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [notice, setNotice] = useState(null);

  const [formData, setFormData] = useState({
    username: '',
    password: '',
    studentId: '',
    studentName: '',
    email: '',
    phoneNumber: '',
    dateOfBirth: '',
    gender: 'Nam',
    address: ''
  });

  const fetchStudents = async () => {
    try {
      setLoading(true);
      const { data } = await axios.get('/api/users/students');
      setStudents(data);
    } catch (err) {
      console.error('Lỗi tải danh sách học sinh:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, []);

  useEffect(() => {
    if (router.query?.deleted) {
      setNotice({
        type: 'success',
        text: `Đã xóa hồ sơ học sinh [${router.query.deleted}] thành công.`
      });
    }
  }, [router.query?.deleted]);

  const payload = {
    ...formData,
    authMode,
    ...(authMode === 'GOOGLE' ? { password: '' } : {})
  };

  const { doRequest, errors, loading: submitting } = useRequest({
    url: '/api/users/createStudent',
    method: 'post',
    body: payload,
    onSuccess: () => {
      setShowAddForm(false);
      setAuthMode('PASSWORD');
      setUsernameTouched(false);
      setFormData({
        username: '',
        password: '',
        studentId: '',
        studentName: '',
        email: '',
        phoneNumber: '',
        dateOfBirth: '',
        gender: 'Nam',
        address: ''
      });
      fetchStudents();
    }
  });

  const handleInputChange = (e) => {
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
    await doRequest();
  };

  const filteredStudents = students.filter((s) => {
    const term = searchTerm.toLowerCase();
    return (
      s.studentName?.toLowerCase().includes(term) ||
      s.studentId?.toLowerCase().includes(term) ||
      s.username?.toLowerCase().includes(term) ||
      s.email?.toLowerCase().includes(term) ||
      s.phoneNumber?.includes(term)
    );
  });

  const handleDeleteClick = async (studentId) => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa học sinh ${studentId}?`)) {
      return;
    }
    setNotice(null);
    try {
      const { data } = await axios.delete(`/api/users/students/${encodeURIComponent(studentId)}`);
      setNotice({
        type: 'success',
        text: data?.message || `Đã xóa học sinh ${studentId} thành công.`
      });
      fetchStudents();
    } catch (err) {
      setNotice({
        type: 'danger',
        text: err.response?.data?.errors?.[0]?.message || 'Không thể xóa học sinh này.'
      });
    }
  };

  return (
    <div className="d-flex flex-column gap-3">
      {/* Header */}
      <div className="d-flex justify-content-between align-items-center pb-2 border-bottom">
        <div>
          <h5 className="fw-bold text-dark mb-0">Quản Lý Học Sinh</h5>
          <small className="text-secondary">Hồ sơ học sinh, phân lớp và tài khoản đăng nhập</small>
        </div>
        <div className="d-flex gap-2">
          <button
            onClick={fetchStudents}
            className="btn btn-outline-secondary btn-sm rounded-1 px-3"
          >
            Làm mới
          </button>
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="btn btn-dark btn-sm rounded-1 px-3"
          >
            {showAddForm ? 'Đóng' : '+ Thêm học sinh'}
          </button>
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

      {/* Form thêm mới học sinh */}
      {showAddForm && (
        <div className="card border rounded-1 p-3 bg-white">
          <div className="fw-semibold small text-dark mb-2">Thêm Hồ Sơ Học Sinh Mới</div>
          <form onSubmit={handleSubmit}>
            <div className="mb-3">
              <div className="btn-group btn-group-sm" role="group">
                <button
                  type="button"
                  onClick={() => setAuthMode('PASSWORD')}
                  className={`btn rounded-1 ${
                    authMode === 'PASSWORD' ? 'btn-dark fw-semibold' : 'btn-outline-secondary'
                  }`}
                >
                  Mật khẩu (+ Google qua Email)
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode('GOOGLE')}
                  className={`btn rounded-1 ${
                    authMode === 'GOOGLE' ? 'btn-dark fw-semibold' : 'btn-outline-secondary'
                  }`}
                >
                  Chỉ dùng Google Auth
                </button>
              </div>
            </div>

            <div className="row g-2">
              <div className="col-md-3">
                <label className="form-label small text-secondary mb-1">Mã Học sinh (studentId) *</label>
                <input
                  required
                  name="studentId"
                  value={formData.studentId}
                  onChange={handleInputChange}
                  placeholder="VD: HS001"
                  className="form-control form-control-sm rounded-1"
                />
              </div>
              <div className="col-md-5">
                <label className="form-label small text-secondary mb-1">Họ và Tên *</label>
                <input
                  required
                  name="studentName"
                  value={formData.studentName}
                  onChange={handleInputChange}
                  placeholder="VD: Nguyễn Hoàng Nam"
                  className="form-control form-control-sm rounded-1"
                />
              </div>
              <div className="col-md-4">
                <label className="form-label small text-secondary mb-1">Email (Google & OTP) *</label>
                <input
                  required
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  placeholder="nam.nh@gmail.com"
                  className="form-control form-control-sm rounded-1"
                />
              </div>

              <div className="col-md-4">
                <label className="form-label small text-secondary mb-1">Tên đăng nhập (Username) *</label>
                <input
                  required
                  name="username"
                  value={formData.username}
                  onChange={handleInputChange}
                  placeholder="VD: hs_nguyenhoangnam"
                  className="form-control form-control-sm rounded-1"
                />
              </div>
              {authMode === 'PASSWORD' && (
                <div className="col-md-4">
                  <label className="form-label small text-secondary mb-1">Mật khẩu ban đầu *</label>
                  <input
                    required
                    type="password"
                    name="password"
                    value={formData.password}
                    onChange={handleInputChange}
                    placeholder="Tối thiểu 6 ký tự"
                    className="form-control form-control-sm rounded-1"
                  />
                </div>
              )}
              <div className="col-md-4">
                <label className="form-label small text-secondary mb-1">Số điện thoại *</label>
                <input
                  required
                  name="phoneNumber"
                  value={formData.phoneNumber}
                  onChange={handleInputChange}
                  placeholder="0987654321"
                  className="form-control form-control-sm rounded-1"
                />
              </div>

              <div className="col-md-4">
                <label className="form-label small text-secondary mb-1">Ngày sinh *</label>
                <input
                  required
                  type="date"
                  name="dateOfBirth"
                  value={formData.dateOfBirth}
                  onChange={handleInputChange}
                  className="form-control form-control-sm rounded-1"
                />
              </div>
              <div className="col-md-4">
                <label className="form-label small text-secondary mb-1">Giới tính *</label>
                <select
                  name="gender"
                  value={formData.gender}
                  onChange={handleInputChange}
                  className="form-select form-select-sm rounded-1"
                >
                  <option value="Nam">Nam</option>
                  <option value="Nữ">Nữ</option>
                  <option value="Khác">Khác</option>
                </select>
              </div>
              <div className="col-md-4">
                <label className="form-label small text-secondary mb-1">Địa chỉ *</label>
                <input
                  required
                  name="address"
                  value={formData.address}
                  onChange={handleInputChange}
                  placeholder="Địa chỉ cư trú..."
                  className="form-control form-control-sm rounded-1"
                />
              </div>
            </div>

            {errors}

            <div className="d-flex justify-content-end gap-2 mt-3">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="btn btn-outline-secondary btn-sm rounded-1 px-3"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="btn btn-dark btn-sm rounded-1 px-3"
              >
                {submitting ? 'Đang lưu...' : 'Lưu học sinh'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Search */}
      <div style={{ maxWidth: '360px', width: '100%' }}>
        <input
          type="text"
          className="form-control form-control-sm rounded-1"
          placeholder="Tìm theo mã HS, tên đăng nhập, họ tên, email..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {/* Table */}
      <div className="card border rounded-1 overflow-hidden bg-white">
        <table className="table table-sm table-hover align-middle mb-0" style={{ fontSize: '13.5px' }}>
          <thead className="table-light">
            <tr className="text-secondary" style={{ fontSize: '12px' }}>
              <th className="py-2 ps-3">MÃ HS</th>
              <th className="py-2">HỌ VÀ TÊN</th>
              <th className="py-2">TÊN ĐĂNG NHẬP</th>
              <th className="py-2">EMAIL</th>
              <th className="py-2">SỐ ĐIỆN THOẠI</th>
              <th className="py-2">GIỚI TÍNH</th>
              <th className="py-2">NGÀY SINH</th>
              <th className="py-2 text-end pe-3">THAO TÁC</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="8" className="text-center py-4 text-muted">
                  Đang tải danh sách...
                </td>
              </tr>
            ) : filteredStudents.length === 0 ? (
              <tr>
                <td colSpan="8" className="text-center py-4 text-muted">
                  Chưa có dữ liệu học sinh.
                </td>
              </tr>
            ) : (
              filteredStudents.map((s) => (
                <tr key={s.studentId}>
                  <td className="ps-3 fw-semibold text-dark font-monospace">{s.studentId}</td>
                  <td className="fw-semibold text-dark">{s.studentName}</td>
                  <td>
                    <code className="text-dark bg-light px-1 border rounded-1 small">
                      {s.username || s.userId}
                    </code>
                  </td>
                  <td className="text-secondary">{s.email}</td>
                  <td>{s.phoneNumber}</td>
                  <td>{s.gender}</td>
                  <td className="text-secondary">{s.dateOfBirth}</td>
                  <td className="text-end pe-3">
                    <div className="d-flex gap-1 justify-content-end">
                      <Link
                        href={`/admin/students/${encodeURIComponent(s.studentId)}`}
                        className="btn btn-outline-secondary btn-sm rounded-1 py-0 px-2"
                        style={{ fontSize: '12px' }}
                      >
                        Chi tiết
                      </Link>
                      <Link
                        href={`/admin/students/${encodeURIComponent(s.studentId)}/edit`}
                        className="btn btn-outline-dark btn-sm rounded-1 py-0 px-2"
                        style={{ fontSize: '12px' }}
                      >
                        Sửa
                      </Link>
                      <button
                        onClick={() => handleDeleteClick(s.studentId)}
                        className="btn btn-outline-danger btn-sm rounded-1 py-0 px-2"
                        style={{ fontSize: '12px' }}
                      >
                        Xóa
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default StudentManagementView;
