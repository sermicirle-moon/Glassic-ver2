import React, { useState, useEffect } from 'react';
import axios from 'axios';

const CLASS_STATUS_LABEL = {
  ACTIVE: 'Đang hoạt động',
  COMPLETED: 'Đã hoàn thành',
  ARCHIVED: 'Đã lưu trữ',
};

const ENROLLMENT_STATUS_LABEL = {
  ACTIVE: 'Đang học',
  TRANSFERRED: 'Chuyển lớp',
  COMPLETED: 'Hoàn thành',
  DROPPED: 'Nghỉ học',
};

const TeacherClassListView = () => {
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // State khi xem chi tiết học sinh của 1 lớp
  const [selectedClass, setSelectedClass] = useState(null);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');

  useEffect(() => {
    const fetchMyClasses = async () => {
      try {
        const { data } = await axios.get('/api/users/teachers/me/classes');
        setClasses(data);
      } catch (err) {
        setError('Không thể tải danh sách lớp phụ trách.');
      } finally {
        setLoading(false);
      }
    };

    fetchMyClasses();
  }, []);

  const handleViewClassStudents = async (classId) => {
    setLoadingStudents(true);
    setStudentSearch('');
    setError('');

    try {
      const { data } = await axios.get(`/api/users/teachers/me/classes/${classId}/students`);
      setSelectedClass(data);
    } catch (err) {
      setError('Không thể tải danh sách học sinh của lớp này.');
    } finally {
      setLoadingStudents(false);
    }
  };

  const handleBackToList = () => {
    setSelectedClass(null);
    setStudentSearch('');
    setError('');
  };

  const formatDate = (rawDate) => {
    if (!rawDate) return '—';
    const isoPart = String(rawDate).slice(0, 10);
    const parts = isoPart.split('-');
    if (parts.length !== 3) return rawDate;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  };

  const filteredClasses = classes.filter((cls) => {
    const keyword = searchTerm.toLowerCase().trim();
    if (!keyword) return true;
    return (
      String(cls.classId || '').toLowerCase().includes(keyword) ||
      String(cls.className || '').toLowerCase().includes(keyword) ||
      String(cls.grade || '').toLowerCase().includes(keyword)
    );
  });

  if (loading) {
    return (
      <div className="card border rounded-1 bg-white p-4">
        <div className="text-secondary small">Đang tải danh sách lớp...</div>
      </div>
    );
  }

  // CHẾ ĐỘ 2: CHI TIẾT DANH SÁCH HỌC SINH CỦA LỚP
  if (selectedClass) {
    const enrollments = selectedClass.enrollments || [];
    const activeCount = enrollments.filter((item) => item.status === 'ACTIVE').length;
    const completedCount = enrollments.filter((item) => item.status === 'COMPLETED').length;
    const historyCount = enrollments.filter(
      (item) => item.status === 'TRANSFERRED' || item.status === 'DROPPED'
    ).length;
    const displayCount =
      selectedClass.status === 'COMPLETED' ? completedCount : activeCount;

    const filteredEnrollments = enrollments.filter((item) => {
      const st = item.student || {};
      const keyword = studentSearch.toLowerCase().trim();
      if (!keyword) return true;
      return (
        String(st.studentId || '').toLowerCase().includes(keyword) ||
        String(st.studentName || '').toLowerCase().includes(keyword)
      );
    });

    return (
      <div className="card border rounded-1 bg-white">
        <div className="p-4 border-bottom d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
          <div>
            <div className="d-flex align-items-center gap-2 mb-1">
              <h5 className="fw-semibold mb-0" style={{ fontSize: '17px' }}>
                Lớp {selectedClass.className}
              </h5>
              <span className="badge bg-light text-dark border rounded-1 fw-medium">
                {selectedClass.classId}
              </span>
            </div>
            <div className="text-secondary" style={{ fontSize: '13px' }}>
              Khối: {selectedClass.grade || '—'} · Sĩ số:{' '}
              {displayCount}/{selectedClass.maxStudents} học sinh
              {historyCount > 0 ? ` (Đã chuyển/nghỉ: ${historyCount})` : ''} · Thời gian:{' '}
              {formatDate(selectedClass.startDate)} – {formatDate(selectedClass.endDate)}
            </div>
          </div>

          <button
            type="button"
            onClick={handleBackToList}
            className="btn btn-outline-dark rounded-1 px-3 py-2"
            style={{ fontSize: '13px' }}
          >
            Quay lại danh sách lớp
          </button>
        </div>

        <div className="p-3 border-bottom bg-light d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2">
          <div className="fw-semibold text-dark" style={{ fontSize: '14px' }}>
            Danh sách học sinh ({filteredEnrollments.length})
          </div>
          <div style={{ width: '100%', maxWidth: '300px' }}>
            <input
              type="text"
              className="form-control form-control-sm rounded-1"
              placeholder="Tìm theo mã hoặc họ tên học sinh..."
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0" style={{ fontSize: '14px' }}>
            <thead className="table-light">
              <tr>
                <th className="ps-4" style={{ width: '60px' }}>STT</th>
                <th>Mã học sinh</th>
                <th>Họ và tên</th>
                <th>Giới tính</th>
                <th>Ngày sinh</th>
                <th>Số điện thoại</th>
                <th>Ngày vào lớp</th>
                <th className="pe-4">Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {filteredEnrollments.length === 0 ? (
                <tr>
                  <td colSpan="8" className="text-center text-secondary py-4">
                    Không có học sinh nào trong lớp này.
                  </td>
                </tr>
              ) : (
                filteredEnrollments.map((item, index) => {
                  const student = item.student || {};
                  const isStudying = item.status === 'ACTIVE';

                  return (
                    <tr key={item.id}>
                      <td className="ps-4 text-secondary">{index + 1}</td>
                      <td className="fw-medium">{student.studentId}</td>
                      <td className="fw-semibold text-dark">{student.studentName}</td>
                      <td>{student.gender || '—'}</td>
                      <td>{formatDate(student.dateOfBirth)}</td>
                      <td>{student.phoneNumber || '—'}</td>
                      <td>{formatDate(item.joinDate)}</td>
                      <td className="pe-4">
                        <span
                          className={`badge rounded-1 border fw-medium px-2 py-1 ${
                            isStudying
                              ? 'bg-light text-success border-success-subtle'
                              : 'bg-light text-secondary'
                          }`}
                        >
                          {ENROLLMENT_STATUS_LABEL[item.status] || item.status}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // CHẾ ĐỘ 1: DANH SÁCH LỚP PHỤ TRÁCH
  return (
    <div className="card border rounded-1 bg-white">
      <div className="p-4 border-bottom d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
        <div>
          <h5 className="fw-semibold mb-1" style={{ fontSize: '17px' }}>
            Danh sách lớp phụ trách
          </h5>
          <div className="text-secondary" style={{ fontSize: '13px' }}>
            Tổng số lớp được phân công: {classes.length} lớp
          </div>
        </div>

        <div style={{ width: '100%', maxWidth: '280px' }}>
          <input
            type="text"
            className="form-control rounded-1"
            style={{ fontSize: '14px' }}
            placeholder="Tìm theo mã lớp, tên lớp, khối..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {error && (
        <div className="p-3 pb-0">
          <div className="alert alert-danger rounded-1 py-2 px-3 small mb-0">
            {error}
          </div>
        </div>
      )}

      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0" style={{ fontSize: '14px' }}>
          <thead className="table-light">
            <tr>
              <th className="ps-4" style={{ width: '60px' }}>STT</th>
              <th>Mã lớp</th>
              <th>Tên lớp</th>
              <th>Khối</th>
              <th>Sĩ số</th>
              <th>Thời gian</th>
              <th>Trạng thái</th>
              <th className="text-end pe-4">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {filteredClasses.length === 0 ? (
              <tr>
                <td colSpan="8" className="text-center text-secondary py-4">
                  Chưa có lớp học nào được phân công.
                </td>
              </tr>
            ) : (
              filteredClasses.map((cls, index) => {
                const activeCount = cls._count?.enrollments ?? 0;
                const isActive = cls.status === 'ACTIVE';

                return (
                  <tr key={cls.classId}>
                    <td className="ps-4 text-secondary">{index + 1}</td>
                    <td className="fw-medium">{cls.classId}</td>
                    <td className="fw-semibold text-dark">{cls.className}</td>
                    <td>{cls.grade || '—'}</td>
                    <td>
                      {activeCount}/{cls.maxStudents} học sinh
                    </td>
                    <td>
                      {formatDate(cls.startDate)} – {formatDate(cls.endDate)}
                    </td>
                    <td>
                      <span
                        className={`badge rounded-1 border fw-medium px-2 py-1 ${
                          isActive
                            ? 'bg-light text-success border-success-subtle'
                            : 'bg-light text-secondary'
                        }`}
                      >
                        {CLASS_STATUS_LABEL[cls.status] || cls.status}
                      </span>
                    </td>
                    <td className="text-end pe-4">
                      <button
                        type="button"
                        disabled={loadingStudents}
                        onClick={() => handleViewClassStudents(cls.classId)}
                        className="btn btn-outline-dark btn-sm rounded-1 px-3"
                      >
                        {loadingStudents ? 'Đang tải...' : 'Danh sách học sinh'}
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default TeacherClassListView;