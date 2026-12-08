import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import axios from 'axios';
import { isAdminRole } from '../../../../utils/roles';

const formatDateVN = (value) => {
  if (!value) return 'Chưa thiết lập';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('vi-VN');
};

const formatTimeRange = (startIso, endIso) => {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(start.getHours())}:${pad(start.getMinutes())} - ${pad(end.getHours())}:${pad(end.getMinutes())}`;
};

const TeacherDetailPage = ({ currentUser }) => {
  const router = useRouter();
  const { teacherId, created, updated } = router.query;

  const [teacher, setTeacher] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [notice, setNotice] = useState(null);

  // State riêng cho khối Đặt lại mật khẩu độc lập
  const [showResetBox, setShowResetBox] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState(null);

  const [deleting, setDeleting] = useState(false);

  const fetchTeacherDetail = useCallback(async () => {
    if (!teacherId) return;
    setLoading(true);
    setLoadError(null);
    try {
      const { data } = await axios.get(`/api/users/teachers/${encodeURIComponent(teacherId)}`);
      setTeacher(data);
    } catch (err) {
      setLoadError(
        err.response?.status === 404
          ? `Không tìm thấy hồ sơ giáo viên với mã [${teacherId}].`
          : err.response?.data?.errors?.[0]?.message || 'Không thể tải thông tin chi tiết giáo viên.'
      );
    } finally {
      setLoading(false);
    }
  }, [teacherId]);

  useEffect(() => {
    if (!router.isReady) return;
    fetchTeacherDetail();
  }, [router.isReady, fetchTeacherDetail]);

  useEffect(() => {
    if (created === '1') {
      setNotice({
        type: 'success',
        text: 'Đã khởi tạo hồ sơ và tài khoản giáo viên mới thành công.'
      });
    } else if (updated === '1') {
      setNotice({
        type: 'success',
        text: 'Đã cập nhật thông tin hồ sơ giáo viên thành công.'
      });
    }
  }, [created, updated]);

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

  const handleResetPassword = async (e) => {
    e.preventDefault();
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
        `/api/users/teachers/${encodeURIComponent(teacher.teacherId)}/reset-password`,
        { newPassword }
      );
      setNotice({
        type: 'success',
        text: data?.message || 'Đã đặt lại mật khẩu thành công.'
      });
      setNewPassword('');
      setConfirmPassword('');
      setShowResetBox(false);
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

  const handleDelete = async () => {
    if (!teacher) return;
    const confirmed = window.confirm(
      `Xác nhận xóa tài khoản và hồ sơ của giáo viên ${teacher.teacherName} [${teacher.teacherId}]? Hành động này không thể hoàn tác.`
    );
    if (!confirmed) return;

    setNotice(null);
    setDeleting(true);
    try {
      await axios.delete(`/api/users/teachers/${encodeURIComponent(teacher.teacherId)}`);
      router.push(`/?tab=teachers&deleted=${encodeURIComponent(teacher.teacherId)}`);
    } catch (err) {
      setNotice({
        type: 'danger',
        text:
          err.response?.data?.errors?.[0]?.message ||
          err.response?.data?.message ||
          'Không thể xóa giáo viên này.'
      });
      setDeleting(false);
    }
  };

  const encodedId = teacher ? encodeURIComponent(teacher.teacherId) : '';

  return (
    <div className="container py-4" style={{ maxWidth: '1040px' }}>
      {/* Header & Breadcrumb */}
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 pb-3 mb-4 border-bottom">
        <div>
          <div className="small text-secondary mb-1">
            <Link href="/?tab=teachers" className="text-secondary text-decoration-none">
              Quản lý giáo viên
            </Link>
            <span className="mx-1">/</span>
            <span className="text-dark fw-semibold font-monospace">{teacherId || '...'}</span>
          </div>
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <h4 className="fw-bold text-dark mb-0">
              {teacher ? teacher.teacherName : 'Chi Tiết Hồ Sơ Giáo Viên'}
            </h4>
            {teacher && (
              <span className="badge text-bg-light border text-dark rounded-1 font-monospace fw-semibold">
                {teacher.teacherId}
              </span>
            )}
          </div>
        </div>

        <div className="d-flex flex-wrap gap-2">
          <Link href="/?tab=teachers" className="btn btn-outline-secondary btn-sm rounded-1 px-3">
            Quay lại danh sách
          </Link>
          {teacher && (
            <>
              <button
                type="button"
                onClick={() => {
                  setShowResetBox((prev) => !prev);
                  setResetError(null);
                }}
                className="btn btn-outline-dark btn-sm rounded-1 px-3"
              >
                {showResetBox ? 'Đóng đặt lại mật khẩu' : 'Đặt lại mật khẩu'}
              </button>
              <Link
                href={`/admin/teachers/${encodedId}/edit`}
                className="btn btn-dark btn-sm rounded-1 px-3 fw-semibold"
              >
                Chỉnh sửa hồ sơ
              </Link>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="btn btn-outline-danger btn-sm rounded-1 px-3"
              >
                {deleting ? 'Đang xóa...' : 'Xóa giáo viên'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Inline Notice */}
      {notice && (
        <div
          className={`alert alert-${notice.type} rounded-1 border py-2 px-3 small mb-4 d-flex justify-content-between align-items-center`}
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

      {/* Loading / Error */}
      {loading ? (
        <div className="card border rounded-1 bg-white p-5 text-center text-secondary small">
          Đang tải hồ sơ giáo viên...
        </div>
      ) : loadError ? (
        <div className="card border rounded-1 bg-white p-4">
          <div className="alert alert-danger rounded-1 border small mb-3">{loadError}</div>
          <div>
            <Link href="/?tab=teachers" className="btn btn-dark btn-sm rounded-1 px-3">
              Quay lại danh sách giáo viên
            </Link>
          </div>
        </div>
      ) : teacher ? (
        <div className="d-flex flex-column gap-4">
          {/* Khối độc lập: Đặt lại mật khẩu */}
          {showResetBox && (
            <div className="card border border-dark rounded-1 bg-white">
              <div className="px-3 py-2 border-bottom bg-light d-flex justify-content-between align-items-center">
                <span className="fw-bold text-dark small text-uppercase" style={{ letterSpacing: '0.4px' }}>
                  Đặt Lại Mật Khẩu Tài Khoản ({teacher.userId})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowResetBox(false);
                    setResetError(null);
                    setNewPassword('');
                    setConfirmPassword('');
                  }}
                  className="btn btn-outline-secondary btn-sm rounded-1 py-0 px-2"
                  style={{ fontSize: '12px' }}
                >
                  Đóng
                </button>
              </div>
              <form onSubmit={handleResetPassword} className="card-body p-3">
                <p className="small text-secondary mb-3">
                  Mật khẩu mới sẽ có hiệu lực ngay lập tức đối với tài khoản{' '}
                  <strong className="text-dark">{teacher.username}</strong> (Mã đăng nhập:{' '}
                  <code className="text-dark bg-light px-1 border rounded-1">{teacher.teacherId}</code> hoặc{' '}
                  <code className="text-dark bg-light px-1 border rounded-1">{teacher.userId}</code>).
                </p>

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

          {/* Khối 1: Thông tin hồ sơ cá nhân & Tài khoản */}
          <div className="row g-3">
            <div className="col-lg-7">
              <div className="card border rounded-1 bg-white h-100">
                <div className="px-3 py-2 border-bottom bg-light">
                  <span className="fw-semibold text-dark small text-uppercase" style={{ letterSpacing: '0.4px' }}>
                    1. Thông tin hồ sơ cá nhân
                  </span>
                </div>
                <div className="card-body p-3">
                  <div className="row g-3 small">
                    <div className="col-sm-6">
                      <div className="text-secondary mb-1">Họ và tên</div>
                      <div className="fw-semibold text-dark">{teacher.teacherName}</div>
                    </div>
                    <div className="col-sm-6">
                      <div className="text-secondary mb-1">Mã giáo viên</div>
                      <div className="fw-semibold text-dark font-monospace">{teacher.teacherId}</div>
                    </div>
                    <div className="col-sm-6">
                      <div className="text-secondary mb-1">Email công vụ</div>
                      <div className="text-dark">{teacher.email}</div>
                    </div>
                    <div className="col-sm-6">
                      <div className="text-secondary mb-1">Số điện thoại</div>
                      <div className="text-dark font-monospace">{teacher.phoneNumber}</div>
                    </div>
                    <div className="col-sm-6">
                      <div className="text-secondary mb-1">Giới tính</div>
                      <div className="text-dark">{teacher.gender}</div>
                    </div>
                    <div className="col-sm-6">
                      <div className="text-secondary mb-1">Ngày sinh</div>
                      <div className="text-dark font-monospace">{teacher.dateOfBirth}</div>
                    </div>
                    <div className="col-12">
                      <div className="text-secondary mb-1">Địa chỉ liên hệ</div>
                      <div className="text-dark">{teacher.address}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="col-lg-5">
              <div className="card border rounded-1 bg-white h-100">
                <div className="px-3 py-2 border-bottom bg-light">
                  <span className="fw-semibold text-dark small text-uppercase" style={{ letterSpacing: '0.4px' }}>
                    Thông tin tài khoản hệ thống
                  </span>
                </div>
                <div className="card-body p-3">
                  <div className="d-flex flex-column gap-3 small">
                    <div className="d-flex justify-content-between align-items-center border-bottom pb-2">
                      <span className="text-secondary">Mã tài khoản (UserID)</span>
                      <code className="text-dark bg-light px-2 py-1 border rounded-1">
                        {teacher.userId}
                      </code>
                    </div>
                    <div className="d-flex justify-content-between align-items-center border-bottom pb-2">
                      <span className="text-secondary">Tên đăng nhập</span>
                      <span className="fw-semibold text-dark font-monospace">{teacher.username}</span>
                    </div>
                    <div className="d-flex justify-content-between align-items-center border-bottom pb-2">
                      <span className="text-secondary">Vai trò</span>
                      <span className="badge text-bg-light border text-dark rounded-1 fw-normal">
                        {teacher.role}
                      </span>
                    </div>
                    <div className="d-flex justify-content-between align-items-center border-bottom pb-2">
                      <span className="text-secondary">Ngày khởi tạo</span>
                      <span className="text-dark">{formatDateVN(teacher.createdAt)}</span>
                    </div>
                    <div className="d-flex justify-content-between align-items-center">
                      <span className="text-secondary">Số bài đăng / tài liệu đã tạo</span>
                      <span className="fw-semibold text-dark">{teacher.postCount || 0}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Khối 2: Danh sách lớp phụ trách */}
          <div className="card border rounded-1 bg-white overflow-hidden">
            <div className="px-3 py-2 border-bottom bg-light d-flex justify-content-between align-items-center">
              <span className="fw-semibold text-dark small text-uppercase" style={{ letterSpacing: '0.4px' }}>
                2. Danh sách lớp học phụ trách ({teacher.homeroomClasses?.length || 0})
              </span>
              <Link
                href="/?tab=classes"
                className="btn btn-outline-secondary btn-sm rounded-1 py-0 px-2"
                style={{ fontSize: '12px' }}
              >
                Mở quản lý lớp học
              </Link>
            </div>
            <div className="table-responsive">
              <table className="table table-sm table-hover align-middle mb-0" style={{ fontSize: '13.5px' }}>
                <thead className="table-light">
                  <tr className="text-secondary" style={{ fontSize: '12px' }}>
                    <th className="py-2 ps-3">MÃ LỚP</th>
                    <th className="py-2">TÊN LỚP</th>
                    <th className="py-2">KHỐI</th>
                    <th className="py-2">SĨ SỐ ĐANG HỌC</th>
                    <th className="py-2">THỜI GIAN KHÓA HỌC</th>
                    <th className="py-2 text-end pe-3">TRẠNG THÁI</th>
                  </tr>
                </thead>
                <tbody>
                  {!teacher.homeroomClasses || teacher.homeroomClasses.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="text-center py-4 text-secondary small">
                        Giáo viên hiện chưa được phân công phụ trách lớp học nào.
                      </td>
                    </tr>
                  ) : (
                    teacher.homeroomClasses.map((c) => (
                      <tr key={c.classId}>
                        <td className="ps-3 fw-semibold font-monospace text-dark">{c.classId}</td>
                        <td className="fw-semibold text-dark">{c.className}</td>
                        <td>
                          <span className="badge text-bg-light border text-secondary rounded-1 fw-normal">
                            {c.grade}
                          </span>
                        </td>
                        <td className="font-monospace">
                          {c.activeStudents} / {c.maxStudents}
                        </td>
                        <td className="text-secondary small">
                          {c.startDate || c.endDate
                            ? `${formatDateVN(c.startDate)} → ${formatDateVN(c.endDate)}`
                            : 'Chưa thiết lập'}
                        </td>
                        <td className="text-end pe-3">
                          <span
                            className={`badge rounded-1 fw-normal border ${
                              c.statusCode === 'ACTIVE'
                                ? 'text-bg-dark border-dark'
                                : 'text-bg-light text-secondary'
                            }`}
                          >
                            {c.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Khối 3: Lịch dạy sắp tới */}
          <div className="card border rounded-1 bg-white overflow-hidden">
            <div className="px-3 py-2 border-bottom bg-light d-flex justify-content-between align-items-center">
              <span className="fw-semibold text-dark small text-uppercase" style={{ letterSpacing: '0.4px' }}>
                3. Lịch dạy sắp tới ({teacher.upcomingSchedules?.length || 0})
              </span>
              <Link
                href="/?tab=schedules"
                className="btn btn-outline-secondary btn-sm rounded-1 py-0 px-2"
                style={{ fontSize: '12px' }}
              >
                Xem toàn bộ lịch học
              </Link>
            </div>
            <div className="table-responsive">
              <table className="table table-sm table-hover align-middle mb-0" style={{ fontSize: '13.5px' }}>
                <thead className="table-light">
                  <tr className="text-secondary" style={{ fontSize: '12px' }}>
                    <th className="py-2 ps-3">NGÀY HỌC</th>
                    <th className="py-2">KHUNG GIỜ</th>
                    <th className="py-2">LỚP HỌC</th>
                    <th className="py-2">PHÒNG HỌC</th>
                    <th className="py-2 pe-3">CHỦ ĐỀ BÀI HỌC</th>
                  </tr>
                </thead>
                <tbody>
                  {!teacher.upcomingSchedules || teacher.upcomingSchedules.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="text-center py-4 text-secondary small">
                        Không có buổi dạy nào sắp diễn ra.
                      </td>
                    </tr>
                  ) : (
                    teacher.upcomingSchedules.map((s) => (
                      <tr key={s.scheduleId}>
                        <td className="ps-3 font-monospace text-dark">
                          {new Date(s.startTime).toLocaleDateString('vi-VN', {
                            weekday: 'short',
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric'
                          })}
                        </td>
                        <td className="font-monospace fw-semibold text-dark">
                          {formatTimeRange(s.startTime, s.endTime)}
                        </td>
                        <td>
                          <span className="fw-semibold text-dark">{s.className}</span>
                          <span className="text-secondary small ms-1">({s.classId})</span>
                        </td>
                        <td className="text-secondary">{s.room || 'Chưa xếp phòng'}</td>
                        <td className="pe-3 text-secondary">{s.lessonTopic || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default TeacherDetailPage;
