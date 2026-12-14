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

const formatDateTimeVN = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const getAuthMethodLabel = (account) => {
  if (!account) return '—';
  if (account.hasPassword === false) return 'Chỉ Google Auth';
  if (account.googleLinked) return 'Mật khẩu + Google';
  return account.email ? 'Mật khẩu / Google' : 'Mật khẩu';
};

const StudentDetailPage = ({ currentUser }) => {
  const router = useRouter();
  const { studentId, created, updated } = router.query;

  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchStudentDetail = useCallback(async () => {
    if (!studentId) return;
    setLoading(true);
    setLoadError(null);
    try {
      const { data } = await axios.get(`/api/users/students/${encodeURIComponent(studentId)}`);
      setStudent(data);
    } catch (err) {
      setLoadError(
        err.response?.status === 404
          ? `Không tìm thấy hồ sơ học sinh với mã [${studentId}].`
          : err.response?.data?.errors?.[0]?.message || 'Không thể tải thông tin chi tiết học sinh.'
      );
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    if (!router.isReady) return;
    fetchStudentDetail();
  }, [router.isReady, fetchStudentDetail]);

  useEffect(() => {
    if (created === '1') {
      setNotice({
        type: 'success',
        text: 'Đã khởi tạo hồ sơ và tài khoản học sinh mới thành công.'
      });
    } else if (updated === '1') {
      setNotice({
        type: 'success',
        text: 'Đã cập nhật thông tin hồ sơ học sinh thành công.'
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

  const handleDelete = async () => {
    if (!student) return;
    const confirmed = window.confirm(
      `Xác nhận xóa hồ sơ và tài khoản của học sinh ${student.studentName} [${student.studentId}]? Hành động này không thể hoàn tác.`
    );
    if (!confirmed) return;

    setNotice(null);
    setDeleting(true);
    try {
      await axios.delete(`/api/users/students/${encodeURIComponent(student.studentId)}`);
      router.push(`/?tab=students&deleted=${encodeURIComponent(student.studentId)}`);
    } catch (err) {
      setNotice({
        type: 'danger',
        text:
          err.response?.data?.errors?.[0]?.message ||
          err.response?.data?.message ||
          'Không thể xóa học sinh này.'
      });
      setDeleting(false);
    }
  };

  const encodedId = student ? encodeURIComponent(student.studentId) : '';

  return (
    <div className="container py-4" style={{ maxWidth: '1040px' }}>
      {/* Header & Breadcrumb */}
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 pb-3 mb-4 border-bottom">
        <div>
          <div className="small text-secondary mb-1">
            <Link href="/?tab=students" className="text-secondary text-decoration-none">
              Quản lý học sinh
            </Link>
            <span className="mx-1">/</span>
            <span className="text-dark fw-semibold font-monospace">{studentId || '...'}</span>
          </div>
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <h4 className="fw-bold text-dark mb-0">
              {student ? student.studentName : 'Chi Tiết Hồ Sơ Học Sinh'}
            </h4>
            {student && (
              <span className="badge text-bg-light border text-dark rounded-1 font-monospace fw-semibold">
                {student.studentId}
              </span>
            )}
          </div>
        </div>

        <div className="d-flex flex-wrap gap-2">
          <Link href="/?tab=students" className="btn btn-outline-secondary btn-sm rounded-1 px-3">
            Quay lại danh sách
          </Link>
          {student && (
            <>
              <Link
                href={`/admin/students/${encodedId}/edit`}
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
                {deleting ? 'Đang xóa...' : 'Xóa học sinh'}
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
          Đang tải hồ sơ học sinh...
        </div>
      ) : loadError ? (
        <div className="card border rounded-1 bg-white p-4">
          <div className="alert alert-danger rounded-1 border small mb-3">{loadError}</div>
          <div>
            <Link href="/?tab=students" className="btn btn-dark btn-sm rounded-1 px-3">
              Quay lại danh sách học sinh
            </Link>
          </div>
        </div>
      ) : student ? (
        <div className="d-flex flex-column gap-4">
          {/* Khối 1: Hồ sơ cá nhân & Tài khoản */}
          <div className="row g-3">
            <div className="col-lg-7">
              <div className="card border rounded-1 bg-white h-100">
                <div className="px-3 py-2 border-bottom bg-light">
                  <span className="fw-semibold text-dark small text-uppercase" style={{ letterSpacing: '0.4px' }}>
                    1. Thông tin hồ sơ học sinh
                  </span>
                </div>
                <div className="card-body p-3">
                  <div className="row g-3 small">
                    <div className="col-sm-6">
                      <div className="text-secondary mb-1">Họ và tên</div>
                      <div className="fw-semibold text-dark">{student.studentName}</div>
                    </div>
                    <div className="col-sm-6">
                      <div className="text-secondary mb-1">Mã học sinh</div>
                      <div className="fw-semibold text-dark font-monospace">{student.studentId}</div>
                    </div>
                    <div className="col-sm-6">
                      <div className="text-secondary mb-1">Email</div>
                      <div className="text-dark">{student.email}</div>
                    </div>
                    <div className="col-sm-6">
                      <div className="text-secondary mb-1">Số điện thoại</div>
                      <div className="text-dark font-monospace">{student.phoneNumber}</div>
                    </div>
                    <div className="col-sm-6">
                      <div className="text-secondary mb-1">Giới tính</div>
                      <div className="text-dark">{student.gender}</div>
                    </div>
                    <div className="col-sm-6">
                      <div className="text-secondary mb-1">Ngày sinh</div>
                      <div className="text-dark font-monospace">{student.dateOfBirth}</div>
                    </div>
                    <div className="col-12">
                      <div className="text-secondary mb-1">Địa chỉ cư trú</div>
                      <div className="text-dark">{student.address}</div>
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
                      <span className="text-secondary">Tên đăng nhập</span>
                      <span className="fw-semibold text-dark font-monospace">{student.username}</span>
                    </div>
                    <div className="d-flex justify-content-between align-items-center border-bottom pb-2">
                      <span className="text-secondary">Phương thức đăng nhập</span>
                      <span className="badge text-bg-light border text-dark rounded-1 fw-normal">
                        {getAuthMethodLabel(student)}
                      </span>
                    </div>
                    <div className="d-flex justify-content-between align-items-center border-bottom pb-2">
                      <span className="text-secondary">Ngày khởi tạo</span>
                      <span className="text-dark">{formatDateVN(student.createdAt)}</span>
                    </div>
                    <div className="d-flex justify-content-between align-items-center border-bottom pb-2">
                      <span className="text-secondary">Dữ liệu học vụ</span>
                      <span className="text-dark">
                        <strong>{student.attendanceCount || 0}</strong> điểm danh ·{' '}
                        <strong>{student.gradeCount || 0}</strong> bảng điểm
                      </span>
                    </div>
                    <div className="p-2 border rounded-1 bg-light text-secondary" style={{ fontSize: '12px' }}>
                      Để đảm bảo quyền riêng tư, quản trị viên không thể trực tiếp đổi mật khẩu. Học sinh tự khôi phục hoặc tạo mật khẩu mới qua mục <strong>Quên mật khẩu?</strong> tại màn hình Đăng nhập.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Khối 2: Lịch sử lớp học / ghi danh */}
          <div className="card border rounded-1 bg-white overflow-hidden">
            <div className="px-3 py-2 border-bottom bg-light d-flex justify-content-between align-items-center">
              <span className="fw-semibold text-dark small text-uppercase" style={{ letterSpacing: '0.4px' }}>
                2. Lịch sử ghi danh lớp học ({student.enrollments?.length || 0})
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
                    <th className="py-2">GIÁO VIÊN CHỦ NHIỆM</th>
                    <th className="py-2">NGÀY VÀO LỚP</th>
                    <th className="py-2 text-end pe-3">TRẠNG THÁI</th>
                  </tr>
                </thead>
                <tbody>
                  {!student.enrollments || student.enrollments.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="text-center py-4 text-secondary small">
                        Học sinh chưa được phân vào lớp học nào.
                      </td>
                    </tr>
                  ) : (
                    student.enrollments.map((e) => (
                      <tr key={e.id}>
                        <td className="ps-3 fw-semibold font-monospace text-dark">{e.classId}</td>
                        <td className="fw-semibold text-dark">{e.className}</td>
                        <td>
                          <span className="badge text-bg-light border text-secondary rounded-1 fw-normal">
                            {e.grade}
                          </span>
                        </td>
                        <td className="text-secondary">
                          {e.homeroomTeacher
                            ? `${e.homeroomTeacher.teacherName} (${e.homeroomTeacher.teacherId})`
                            : 'Chưa phân công'}
                        </td>
                        <td className="text-secondary small">{formatDateVN(e.joinDate)}</td>
                        <td className="text-end pe-3">
                          <span
                            className={`badge rounded-1 fw-normal border ${
                              e.statusCode === 'ACTIVE'
                                ? 'text-bg-dark border-dark'
                                : 'text-bg-light text-secondary'
                            }`}
                          >
                            {e.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Khối 3: Bảng điểm & Điểm danh gần nhất */}
          <div className="row g-3">
            <div className="col-lg-6">
              <div className="card border rounded-1 bg-white overflow-hidden h-100">
                <div className="px-3 py-2 border-bottom bg-light">
                  <span className="fw-semibold text-dark small text-uppercase" style={{ letterSpacing: '0.4px' }}>
                    3. Bảng điểm theo lớp ({student.grades?.length || 0})
                  </span>
                </div>
                <div className="table-responsive">
                  <table className="table table-sm table-hover align-middle mb-0" style={{ fontSize: '13px' }}>
                    <thead className="table-light">
                      <tr className="text-secondary" style={{ fontSize: '11.5px' }}>
                        <th className="py-2 ps-3">LỚP</th>
                        <th className="py-2 text-center">GIỮA KỲ</th>
                        <th className="py-2 text-center">CUỐI KỲ</th>
                        <th className="py-2 text-center pe-3">TRUNG BÌNH</th>
                      </tr>
                    </thead>
                    <tbody>
                      {!student.grades || student.grades.length === 0 ? (
                        <tr>
                          <td colSpan="4" className="text-center py-4 text-secondary small">
                            Chưa có dữ liệu điểm số.
                          </td>
                        </tr>
                      ) : (
                        student.grades.map((g) => (
                          <tr key={g.id}>
                            <td className="ps-3">
                              <div className="fw-semibold text-dark">{g.className}</div>
                              {g.comment && (
                                <div className="text-secondary" style={{ fontSize: '11.5px' }}>
                                  {g.comment}
                                </div>
                              )}
                            </td>
                            <td className="text-center font-monospace">
                              {g.midtermScore ?? '—'}
                            </td>
                            <td className="text-center font-monospace">
                              {g.finalScore ?? '—'}
                            </td>
                            <td className="text-center font-monospace fw-semibold pe-3">
                              {g.averageScore ?? '—'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="col-lg-6">
              <div className="card border rounded-1 bg-white overflow-hidden h-100">
                <div className="px-3 py-2 border-bottom bg-light">
                  <span className="fw-semibold text-dark small text-uppercase" style={{ letterSpacing: '0.4px' }}>
                    4. Điểm danh gần nhất ({student.recentAttendance?.length || 0})
                  </span>
                </div>
                <div className="table-responsive">
                  <table className="table table-sm table-hover align-middle mb-0" style={{ fontSize: '13px' }}>
                    <thead className="table-light">
                      <tr className="text-secondary" style={{ fontSize: '11.5px' }}>
                        <th className="py-2 ps-3">BUỔI HỌC</th>
                        <th className="py-2">LỚP</th>
                        <th className="py-2 text-end pe-3">TRẠNG THÁI</th>
                      </tr>
                    </thead>
                    <tbody>
                      {!student.recentAttendance || student.recentAttendance.length === 0 ? (
                        <tr>
                          <td colSpan="3" className="text-center py-4 text-secondary small">
                            Chưa có lịch sử điểm danh.
                          </td>
                        </tr>
                      ) : (
                        student.recentAttendance.map((rec) => (
                          <tr key={rec.id}>
                            <td className="ps-3">
                              <div className="font-monospace text-dark" style={{ fontSize: '12px' }}>
                                {formatDateTimeVN(rec.startTime)}
                              </div>
                              {rec.notes && (
                                <div className="text-secondary" style={{ fontSize: '11.5px' }}>
                                  {rec.notes}
                                </div>
                              )}
                            </td>
                            <td className="text-dark">{rec.className}</td>
                            <td className="text-end pe-3">
                              <span
                                className={`badge rounded-1 fw-normal border ${
                                  rec.statusCode === 'PRESENT'
                                    ? 'text-bg-light text-dark'
                                    : rec.statusCode === 'ABSENT'
                                    ? 'text-bg-danger border-danger'
                                    : 'text-bg-light text-secondary'
                                }`}
                              >
                                {rec.status}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default StudentDetailPage;
