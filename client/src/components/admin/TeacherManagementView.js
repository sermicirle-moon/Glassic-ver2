import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import axios from 'axios';

const TeacherManagementView = () => {
  const router = useRouter();
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [assignmentFilter, setAssignmentFilter] = useState('ALL'); // ALL | ASSIGNED | UNASSIGNED
  const [deletingId, setDeletingId] = useState(null);
  const [notice, setNotice] = useState(null); // { type: 'success' | 'danger', text: string }

  const fetchTeachers = async () => {
    try {
      setLoading(true);
      const { data } = await axios.get('/api/users/teachers');
      setTeachers(data || []);
    } catch (err) {
      setNotice({
        type: 'danger',
        text: err.response?.data?.errors?.[0]?.message || 'Không thể tải danh sách giáo viên.'
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeachers();
  }, []);

  useEffect(() => {
    if (router.query.deleted) {
      setNotice({
        type: 'success',
        text: `Đã xóa hồ sơ và tài khoản giáo viên [${router.query.deleted}] thành công.`
      });
      router.replace('/?tab=teachers', undefined, { shallow: true });
    }
  }, [router.query.deleted]);

  const handleDeleteClick = async (teacher) => {
    const confirmed = window.confirm(
      `Xác nhận xóa tài khoản và hồ sơ của giáo viên ${teacher.teacherName} [${teacher.teacherId}]? Hành động này không thể hoàn tác.`
    );
    if (!confirmed) return;

    setNotice(null);
    setDeletingId(teacher.teacherId);
    try {
      const { data } = await axios.delete(`/api/users/teachers/${encodeURIComponent(teacher.teacherId)}`);
      setNotice({
        type: 'success',
        text: data?.message || `Đã xóa giáo viên [${teacher.teacherId}] thành công.`
      });
      await fetchTeachers();
    } catch (err) {
      setNotice({
        type: 'danger',
        text:
          err.response?.data?.errors?.[0]?.message ||
          err.response?.data?.message ||
          'Không thể xóa giáo viên này.'
      });
    } finally {
      setDeletingId(null);
    }
  };

  const filteredTeachers = teachers.filter((t) => {
    const term = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !term ||
      t.teacherName?.toLowerCase().includes(term) ||
      t.teacherId?.toLowerCase().includes(term) ||
      t.email?.toLowerCase().includes(term) ||
      t.phoneNumber?.toLowerCase().includes(term) ||
      t.username?.toLowerCase().includes(term);

    if (!matchesSearch) return false;

    const activeCount = t.activeClassCount || 0;
    if (assignmentFilter === 'ASSIGNED') return activeCount > 0;
    if (assignmentFilter === 'UNASSIGNED') return activeCount === 0;
    return true;
  });

  const assignedTotal = teachers.filter((t) => (t.activeClassCount || 0) > 0).length;
  const unassignedTotal = teachers.length - assignedTotal;

  return (
    <div className="d-flex flex-column gap-3">
      {/* Header */}
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2 pb-2 border-bottom">
        <div>
          <h5 className="fw-bold text-dark mb-0">Quản Lý Giáo Viên</h5>
          <small className="text-secondary">
            Danh sách nhân sự giảng dạy, lớp phụ trách và tài khoản hệ thống
          </small>
        </div>
        <div className="d-flex gap-2">
          <button
            type="button"
            onClick={fetchTeachers}
            className="btn btn-outline-secondary btn-sm rounded-1 px-3"
          >
            Làm mới
          </button>
          <Link
            href="/admin/teachers/new"
            className="btn btn-dark btn-sm rounded-1 px-3 fw-semibold"
          >
            + Thêm giáo viên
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

      {/* Search & Filter */}
      <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-2">
        <div className="d-flex flex-wrap align-items-center gap-2">
          <input
            type="text"
            className="form-control form-control-sm rounded-1"
            style={{ width: '300px' }}
            placeholder="Tìm theo mã GV, họ tên, email, SĐT..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />

          <div className="btn-group btn-group-sm" role="group">
            <button
              type="button"
              onClick={() => setAssignmentFilter('ALL')}
              className={`btn rounded-start-1 ${
                assignmentFilter === 'ALL' ? 'btn-dark text-white fw-semibold' : 'btn-outline-secondary'
              }`}
            >
              Tất cả ({teachers.length})
            </button>
            <button
              type="button"
              onClick={() => setAssignmentFilter('ASSIGNED')}
              className={`btn ${
                assignmentFilter === 'ASSIGNED' ? 'btn-dark text-white fw-semibold' : 'btn-outline-secondary'
              }`}
            >
              Đang phụ trách lớp ({assignedTotal})
            </button>
            <button
              type="button"
              onClick={() => setAssignmentFilter('UNASSIGNED')}
              className={`btn rounded-end-1 ${
                assignmentFilter === 'UNASSIGNED' ? 'btn-dark text-white fw-semibold' : 'btn-outline-secondary'
              }`}
            >
              Chưa phân công ({unassignedTotal})
            </button>
          </div>
        </div>

        <small className="text-secondary">
          Hiển thị <strong>{filteredTeachers.length}</strong> / {teachers.length} giáo viên
        </small>
      </div>

      {/* Table */}
      <div className="card border rounded-1 overflow-hidden bg-white">
        <div className="table-responsive">
          <table className="table table-sm table-hover align-middle mb-0" style={{ fontSize: '13.5px' }}>
            <thead className="table-light">
              <tr className="text-secondary" style={{ fontSize: '12px' }}>
                <th className="py-2 ps-3">MÃ GV</th>
                <th className="py-2">HỌ VÀ TÊN</th>
                <th className="py-2">LIÊN HỆ</th>
                <th className="py-2">LỚP PHỤ TRÁCH</th>
                <th className="py-2">GIỚI TÍNH / NGÀY SINH</th>
                <th className="py-2">USERID</th>
                <th className="py-2 text-end pe-3">THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" className="text-center py-4 text-muted">
                    Đang tải danh sách...
                  </td>
                </tr>
              ) : filteredTeachers.length === 0 ? (
                <tr>
                  <td colSpan="7" className="text-center py-4 text-muted">
                    Không tìm thấy dữ liệu giáo viên phù hợp.
                  </td>
                </tr>
              ) : (
                filteredTeachers.map((t) => {
                  const activeClasses = (t.homeroomClasses || []).filter(
                    (c) => c.statusCode === 'ACTIVE'
                  );
                  const encodedId = encodeURIComponent(t.teacherId);

                  return (
                    <tr key={t.teacherId}>
                      <td className="ps-3 fw-semibold text-dark font-monospace">
                        {t.teacherId}
                      </td>
                      <td>
                        <Link
                          href={`/admin/teachers/${encodedId}`}
                          className="fw-semibold text-dark text-decoration-none"
                        >
                          {t.teacherName}
                        </Link>
                        {t.username && (
                          <div className="text-secondary font-monospace" style={{ fontSize: '11.5px' }}>
                            @{t.username}
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="text-dark">{t.email}</div>
                        <div className="text-secondary small" style={{ fontSize: '12px' }}>
                          {t.phoneNumber}
                        </div>
                      </td>
                      <td>
                        {activeClasses.length > 0 ? (
                          <div className="d-flex flex-wrap gap-1">
                            {activeClasses.map((c) => (
                              <span
                                key={c.classId}
                                className="badge text-bg-light border text-dark rounded-1 fw-normal"
                                style={{ fontSize: '11.5px' }}
                                title={`${c.className} (${c.grade}) - ${c.activeStudents}/${c.maxStudents} HS`}
                              >
                                {c.className}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-secondary small">Chưa phân công</span>
                        )}
                      </td>
                      <td>
                        <div className="text-dark">{t.gender}</div>
                        <div className="text-secondary small" style={{ fontSize: '12px' }}>
                          {t.dateOfBirth}
                        </div>
                      </td>
                      <td>
                        <code className="text-dark bg-light px-1 border rounded-1 small">
                          {t.userId}
                        </code>
                      </td>
                      <td className="text-end pe-3">
                        <div className="d-flex gap-1 justify-content-end">
                          <Link
                            href={`/admin/teachers/${encodedId}`}
                            className="btn btn-outline-secondary btn-sm rounded-1 py-0 px-2"
                            style={{ fontSize: '12px' }}
                          >
                            Chi tiết
                          </Link>
                          <Link
                            href={`/admin/teachers/${encodedId}/edit`}
                            className="btn btn-outline-primary btn-sm rounded-1 py-0 px-2"
                            style={{ fontSize: '12px' }}
                          >
                            Sửa
                          </Link>
                          <button
                            type="button"
                            disabled={deletingId === t.teacherId}
                            onClick={() => handleDeleteClick(t)}
                            className="btn btn-outline-danger btn-sm rounded-1 py-0 px-2"
                            style={{ fontSize: '12px' }}
                          >
                            {deletingId === t.teacherId ? 'Đang xóa...' : 'Xóa'}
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
    </div>
  );
};

export default TeacherManagementView;
