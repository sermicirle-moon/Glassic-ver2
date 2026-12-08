import React, { useState, useEffect } from 'react';
import axios from 'axios';

const computeAverage = (midtermRaw, finalRaw) => {
  if (midtermRaw === '' || midtermRaw === null || midtermRaw === undefined) return null;
  if (finalRaw === '' || finalRaw === null || finalRaw === undefined) return null;
  const m = Number(midtermRaw);
  const f = Number(finalRaw);
  if (Number.isNaN(m) || Number.isNaN(f)) return null;
  return Math.round((m * 0.3 + f * 0.7) * 100) / 100;
};

const getAcademicRank = (avg) => {
  if (avg === null || avg === undefined) {
    return { label: 'Chưa đủ điểm', className: 'bg-light text-secondary' };
  }
  if (avg >= 8.0) {
    return { label: 'Giỏi', className: 'bg-light text-success border-success-subtle' };
  }
  if (avg >= 6.5) {
    return { label: 'Khá', className: 'bg-light text-primary border-primary-subtle' };
  }
  if (avg >= 5.0) {
    return { label: 'Trung bình', className: 'bg-light text-dark' };
  }
  return { label: 'Yếu', className: 'bg-light text-danger border-danger-subtle' };
};

const TeacherGradesView = () => {
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [loadingClasses, setLoadingClasses] = useState(true);

  const [classInfo, setClassInfo] = useState(null);
  const [records, setRecords] = useState([]);
  const [loadingGrades, setLoadingGrades] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // 1. Tải danh sách lớp giảng viên phụ trách
  useEffect(() => {
    const fetchClasses = async () => {
      try {
        const { data } = await axios.get('/api/users/teachers/me/classes');
        setClasses(data || []);
        if (data && data.length > 0) {
          setSelectedClassId(data[0].classId);
        }
      } catch (err) {
        setError('Không thể tải danh sách lớp phụ trách.');
      } finally {
        setLoadingClasses(false);
      }
    };

    fetchClasses();
  }, []);

  // 2. Tải bảng điểm khi đổi lớp được chọn
  useEffect(() => {
    if (!selectedClassId) return;

    const fetchClassGrades = async () => {
      setLoadingGrades(true);
      setError('');
      setSuccessMessage('');
      try {
        const { data } = await axios.get(
          `/api/users/teachers/me/classes/${selectedClassId}/grades`
        );
        setClassInfo(data.classInfo);
        setRecords(
          (data.students || []).map((st) => ({
            ...st,
            midtermScore: st.midtermScore !== null ? String(st.midtermScore) : '',
            finalScore: st.finalScore !== null ? String(st.finalScore) : '',
            comment: st.comment || '',
          }))
        );
      } catch (err) {
        setError('Không thể tải bảng điểm của lớp này.');
      } finally {
        setLoadingGrades(false);
      }
    };

    fetchClassGrades();
  }, [selectedClassId]);

  const handleFieldChange = (studentId, field, value) => {
    setSuccessMessage('');
    setError('');
    setRecords((prev) =>
      prev.map((item) =>
        item.studentId === studentId ? { ...item, [field]: value } : item
      )
    );
  };

  const handleSaveGrades = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccessMessage('');

    try {
      const payload = {
        records: records.map((r) => ({
          studentId: r.studentId,
          midtermScore: r.midtermScore === '' ? null : Number(r.midtermScore),
          finalScore: r.finalScore === '' ? null : Number(r.finalScore),
          comment: r.comment,
        })),
      };

      await axios.post(
        `/api/users/teachers/me/classes/${selectedClassId}/grades`,
        payload
      );
      setSuccessMessage('Đã lưu bảng điểm và nhận xét học tập thành công.');
    } catch (err) {
      const apiErrors = err.response?.data?.errors;
      if (Array.isArray(apiErrors) && apiErrors.length > 0) {
        setError(apiErrors.map((e) => e.message).join('. '));
      } else {
        setError('Lỗi khi lưu bảng điểm. Vui lòng kiểm tra lại giá trị điểm (0 – 10).');
      }
    } finally {
      setSaving(false);
    }
  };

  if (loadingClasses) {
    return (
      <div className="card border rounded-1 bg-white p-4">
        <div className="text-secondary small">Đang tải danh sách lớp...</div>
      </div>
    );
  }

  if (classes.length === 0) {
    return (
      <div className="card border rounded-1 bg-white p-4">
        <h5 className="fw-semibold mb-2" style={{ fontSize: '17px' }}>
          Quản lý kết quả học tập
        </h5>
        <p className="text-secondary mb-0" style={{ fontSize: '14px' }}>
          Bạn chưa được phân công phụ trách lớp học nào.
        </p>
      </div>
    );
  }

  const filteredRecords = records.filter((item) => {
    const keyword = searchTerm.toLowerCase().trim();
    if (!keyword) return true;
    return (
      String(item.studentId || '').toLowerCase().includes(keyword) ||
      String(item.studentName || '').toLowerCase().includes(keyword)
    );
  });

  // Thống kê nhanh điểm trung bình cả lớp
  const validAverages = records
    .map((r) => computeAverage(r.midtermScore, r.finalScore))
    .filter((v) => v !== null);

  const classMean =
    validAverages.length > 0
      ? (validAverages.reduce((sum, val) => sum + val, 0) / validAverages.length).toFixed(2)
      : '—';

  const passedCount = validAverages.filter((v) => v >= 5.0).length;

  return (
    <div className="card border rounded-1 bg-white">
      {/* Thanh tiêu đề & Chọn lớp */}
      <div className="p-4 border-bottom d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3">
        <div>
          <h5 className="fw-semibold mb-1" style={{ fontSize: '17px' }}>
            Quản lý kết quả học tập
          </h5>
          <div className="text-secondary" style={{ fontSize: '13px' }}>
            Nhập điểm giữa kỳ (30%), điểm cuối kỳ (70%) và nhận xét đánh giá cho từng học sinh
          </div>
        </div>

        <div className="d-flex flex-column flex-sm-row gap-2">
          <select
            className="form-select rounded-1"
            style={{ fontSize: '14px', minWidth: '220px' }}
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
          >
            {classes.map((cls) => (
              <option key={cls.classId} value={cls.classId}>
                Lớp {cls.className} ({cls.classId})
              </option>
            ))}
          </select>

          <input
            type="text"
            className="form-control rounded-1"
            style={{ fontSize: '14px', minWidth: '220px' }}
            placeholder="Tìm mã hoặc tên học sinh..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* Thanh thống kê tổng hợp */}
      <div
        className="p-3 border-bottom bg-light d-flex flex-wrap justify-content-between align-items-center gap-3"
        style={{ fontSize: '13px' }}
      >
        <div className="d-flex flex-wrap gap-3">
          <span>
            Lớp: <strong className="text-dark">{classInfo?.className || selectedClassId}</strong>
          </span>
          <span className="text-secondary">|</span>
          <span>
            Sĩ số: <strong className="text-dark">{records.length}</strong>
          </span>
          <span>
            Đã hoàn thành điểm:{' '}
            <strong className="text-dark">
              {validAverages.length}/{records.length}
            </strong>
          </span>
          <span>
            Điểm TB lớp: <strong className="text-dark">{classMean}</strong>
          </span>
          <span>
            Đạt (≥ 5.0): <strong className="text-success">{passedCount}</strong>
          </span>
        </div>
      </div>

      {error && (
        <div className="p-3 pb-0">
          <div className="alert alert-danger rounded-1 py-2 px-3 small mb-0">
            {error}
          </div>
        </div>
      )}

      {successMessage && (
        <div className="p-3 pb-0">
          <div className="alert alert-success rounded-1 py-2 px-3 small mb-0">
            {successMessage}
          </div>
        </div>
      )}

      {loadingGrades ? (
        <div className="p-4 text-secondary small">Đang tải bảng điểm lớp học...</div>
      ) : (
        <form onSubmit={handleSaveGrades}>
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0" style={{ fontSize: '14px' }}>
              <thead className="table-light">
                <tr>
                  <th className="ps-4" style={{ width: '55px' }}>STT</th>
                  <th style={{ width: '120px' }}>Mã HS</th>
                  <th style={{ minWidth: '170px' }}>Họ và tên</th>
                  <th style={{ width: '135px' }}>Giữa kỳ (30%)</th>
                  <th style={{ width: '135px' }}>Cuối kỳ (70%)</th>
                  <th style={{ width: '100px' }}>Điểm TB</th>
                  <th style={{ width: '125px' }}>Xếp loại</th>
                  <th className="pe-4" style={{ minWidth: '210px' }}>Nhận xét</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="text-center text-secondary py-4">
                      Không có học sinh nào trong lớp này.
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((student, index) => {
                    const avg = computeAverage(student.midtermScore, student.finalScore);
                    const rank = getAcademicRank(avg);

                    return (
                      <tr key={student.studentId}>
                        <td className="ps-4 text-secondary">{index + 1}</td>
                        <td className="fw-medium">{student.studentId}</td>
                        <td className="fw-semibold text-dark">{student.studentName}</td>
                        <td>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="10"
                            className="form-control form-control-sm rounded-1"
                            placeholder="0.0 - 10"
                            value={student.midtermScore}
                            onChange={(e) =>
                              handleFieldChange(student.studentId, 'midtermScore', e.target.value)
                            }
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="10"
                            className="form-control form-control-sm rounded-1"
                            placeholder="0.0 - 10"
                            value={student.finalScore}
                            onChange={(e) =>
                              handleFieldChange(student.studentId, 'finalScore', e.target.value)
                            }
                          />
                        </td>
                        <td className="fw-bold text-dark">
                          {avg !== null ? avg.toFixed(2) : '—'}
                        </td>
                        <td>
                          <span
                            className={`badge rounded-1 border fw-medium px-2 py-1 ${rank.className}`}
                          >
                            {rank.label}
                          </span>
                        </td>
                        <td className="pe-4">
                          <input
                            type="text"
                            className="form-control form-control-sm rounded-1"
                            placeholder="Nhập nhận xét..."
                            value={student.comment}
                            onChange={(e) =>
                              handleFieldChange(student.studentId, 'comment', e.target.value)
                            }
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {records.length > 0 && (
            <div className="p-4 border-top d-flex justify-content-end bg-light">
              <button
                type="submit"
                disabled={saving}
                className="btn btn-dark rounded-1 px-4"
                style={{ fontSize: '14px' }}
              >
                {saving ? 'Đang lưu bảng điểm...' : 'Lưu bảng điểm'}
              </button>
            </div>
          )}
        </form>
      )}
    </div>
  );
};

export default TeacherGradesView;