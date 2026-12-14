import React, { useState, useEffect } from 'react';
import axios from 'axios';

const parseInputScore = (raw) => {
  if (raw === '' || raw === null || raw === undefined) return null;
  const num = Number(raw);
  if (Number.isNaN(num) || num < 0 || num > 10) return null;
  return num;
};

const computeWeightedAverage = (record, weights) => {
  const m = parseInputScore(record.midtermScore);
  const f = parseInputScore(record.finalScore);
  if (m === null || f === null) return null;

  const att = parseInputScore(record.attendanceScore);
  const comp = parseInputScore(record.componentScore);

  const items = [];
  if (att !== null && weights.attendanceWeight > 0) {
    items.push({ score: att, weight: weights.attendanceWeight });
  }
  if (comp !== null && weights.componentWeight > 0) {
    items.push({ score: comp, weight: weights.componentWeight });
  }
  if (weights.midtermWeight > 0) {
    items.push({ score: m, weight: weights.midtermWeight });
  }
  if (weights.finalWeight > 0) {
    items.push({ score: f, weight: weights.finalWeight });
  }

  const totalWeight = items.reduce((sum, it) => sum + it.weight, 0);
  if (totalWeight <= 0) return null;

  const weighted = items.reduce((sum, it) => sum + it.score * it.weight, 0) / totalWeight;
  return Math.round(weighted * 100) / 100;
};

const getAcademicRank = (avg) => {
  if (avg === null || avg === undefined) {
    return { label: 'Chưa đủ điểm', className: 'bg-light text-secondary' };
  }
  if (avg >= 9.0) {
    return { label: 'Xuất sắc', className: 'bg-light text-success border-success-subtle' };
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

  // Cấu hình trọng số (%)
  const [showWeightEditor, setShowWeightEditor] = useState(false);
  const [weightPct, setWeightPct] = useState({
    attendance: 10,
    component: 20,
    midterm: 30,
    final: 40,
  });
  const [savingWeights, setSavingWeights] = useState(false);

  const [saving, setSaving] = useState(false);
  const [locking, setLocking] = useState(false);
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
  const fetchClassGrades = async (targetId) => {
    if (!targetId) return;
    setLoadingGrades(true);
    setError('');
    setSuccessMessage('');
    try {
      const { data } = await axios.get(
        `/api/users/teachers/me/classes/${targetId}/grades`
      );
      setClassInfo(data.classInfo);
      if (data.classInfo) {
        setWeightPct({
          attendance: Math.round((data.classInfo.attendanceWeight ?? 0.1) * 100),
          component: Math.round((data.classInfo.componentWeight ?? 0.2) * 100),
          midterm: Math.round((data.classInfo.midtermWeight ?? 0.3) * 100),
          final: Math.round((data.classInfo.finalWeight ?? 0.4) * 100),
        });
      }
      setRecords(
        (data.students || []).map((st) => ({
          ...st,
          attendanceScore: st.attendanceScore !== null ? String(st.attendanceScore) : '',
          componentScore: st.componentScore !== null ? String(st.componentScore) : '',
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

  useEffect(() => {
    fetchClassGrades(selectedClassId);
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

  const handleSaveWeights = async () => {
    const sum =
      Number(weightPct.attendance) +
      Number(weightPct.component) +
      Number(weightPct.midterm) +
      Number(weightPct.final);

    if (sum !== 100) {
      setError(`Tổng 4 trọng số phải bằng 100% (hiện tại là ${sum}%).`);
      return;
    }

    setSavingWeights(true);
    setError('');
    setSuccessMessage('');
    try {
      const { data } = await axios.patch(
        `/api/users/teachers/me/classes/${selectedClassId}/weights`,
        {
          attendanceWeight: Number(weightPct.attendance) / 100,
          componentWeight: Number(weightPct.component) / 100,
          midtermWeight: Number(weightPct.midterm) / 100,
          finalWeight: Number(weightPct.final) / 100,
        }
      );
      setClassInfo((prev) => ({
        ...prev,
        ...data.weights,
      }));
      setShowWeightEditor(false);
      setSuccessMessage('Đã cập nhật cấu hình trọng số điểm. Nhấn "Lưu bảng điểm" để tính lại điểm tổng kết.');
    } catch (err) {
      setError(err.response?.data?.errors?.[0]?.message || 'Không thể cập nhật trọng số.');
    } finally {
      setSavingWeights(false);
    }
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
          attendanceScore: r.attendanceScore === '' ? null : Number(r.attendanceScore),
          componentScore: r.componentScore === '' ? null : Number(r.componentScore),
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
        setError(apiErrors.map((item) => item.message).join('. '));
      } else {
        setError('Lỗi khi lưu bảng điểm. Vui lòng kiểm tra lại giá trị điểm (0 – 10).');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleLock = async () => {
    const nextLocked = !classInfo?.isGradeLocked;
    setLocking(true);
    setError('');
    setSuccessMessage('');
    try {
      const { data } = await axios.patch(
        `/api/users/teachers/me/classes/${selectedClassId}/grades/lock`,
        { isGradeLocked: nextLocked }
      );
      setClassInfo((prev) => ({ ...prev, isGradeLocked: data.isGradeLocked }));
      setSuccessMessage(data.message);
    } catch (err) {
      setError('Không thể thay đổi trạng thái khóa sổ điểm.');
    } finally {
      setLocking(false);
    }
  };

  const handleExportCsv = () => {
    const weights = {
      attendanceWeight: classInfo?.attendanceWeight ?? 0.1,
      componentWeight: classInfo?.componentWeight ?? 0.2,
      midtermWeight: classInfo?.midtermWeight ?? 0.3,
      finalWeight: classInfo?.finalWeight ?? 0.4,
    };

    const headers = [
      'STT',
      'Ma HS',
      'Ho va ten',
      'Ty le chuyen can (%)',
      'Diem chuyen can',
      'Diem thanh phan',
      'Diem giua ky',
      'Diem cuoi ky',
      'Diem trung binh',
      'Xep loai',
      'Nhan xet',
    ];

    const rows = records.map((st, idx) => {
      const avg = computeWeightedAverage(st, weights);
      const rank = getAcademicRank(avg);
      return [
        idx + 1,
        st.studentId,
        `"${String(st.studentName || '').replace(/"/g, '""')}"`,
        st.attendanceRate !== null && st.attendanceRate !== undefined ? st.attendanceRate : '',
        st.attendanceScore,
        st.componentScore,
        st.midtermScore,
        st.finalScore,
        avg !== null ? avg.toFixed(2) : '',
        `"${rank.label}"`,
        `"${String(st.comment || '').replace(/"/g, '""')}"`,
      ].join(',');
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `BangDiem_${selectedClassId}.csv`;
    link.click();
    URL.revokeObjectURL(url);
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

  const activeWeights = {
    attendanceWeight: classInfo?.attendanceWeight ?? 0.1,
    componentWeight: classInfo?.componentWeight ?? 0.2,
    midtermWeight: classInfo?.midtermWeight ?? 0.3,
    finalWeight: classInfo?.finalWeight ?? 0.4,
  };

  const isLocked = Boolean(classInfo?.isGradeLocked);

  const filteredRecords = records.filter((item) => {
    const keyword = searchTerm.toLowerCase().trim();
    if (!keyword) return true;
    return (
      String(item.studentId || '').toLowerCase().includes(keyword) ||
      String(item.studentName || '').toLowerCase().includes(keyword)
    );
  });

  const validAverages = records
    .map((r) => computeWeightedAverage(r, activeWeights))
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
          <div className="d-flex align-items-center gap-2 mb-1">
            <h5 className="fw-semibold mb-0" style={{ fontSize: '17px' }}>
              Quản lý kết quả học tập
            </h5>
            {isLocked && (
              <span className="badge rounded-1 bg-light text-danger border border-danger-subtle fw-medium">
                Đã chốt sổ điểm
              </span>
            )}
          </div>
          <div className="text-secondary" style={{ fontSize: '13px' }}>
            Trọng số hiện tại: Chuyên cần ({Math.round(activeWeights.attendanceWeight * 100)}%) •
            Thành phần ({Math.round(activeWeights.componentWeight * 100)}%) •
            Giữa kỳ ({Math.round(activeWeights.midtermWeight * 100)}%) •
            Cuối kỳ ({Math.round(activeWeights.finalWeight * 100)}%)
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
            style={{ fontSize: '14px', minWidth: '200px' }}
            placeholder="Tìm mã hoặc tên học sinh..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* Thanh thống kê tổng hợp & Công cụ */}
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
            Hoàn thành điểm:{' '}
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

        <div className="d-flex flex-wrap gap-2">
          {!isLocked && (
            <button
              type="button"
              className="btn btn-sm btn-outline-dark rounded-1"
              onClick={() => setShowWeightEditor((prev) => !prev)}
            >
              Cấu hình trọng số
            </button>
          )}
          <button
            type="button"
            className="btn btn-sm btn-outline-dark rounded-1"
            onClick={handleExportCsv}
            disabled={records.length === 0}
          >
            Xuất Excel (CSV)
          </button>
          <button
            type="button"
            className={`btn btn-sm rounded-1 ${isLocked ? 'btn-outline-danger' : 'btn-outline-secondary'}`}
            onClick={handleToggleLock}
            disabled={locking}
          >
            {isLocked ? 'Mở khóa sổ điểm' : 'Chốt sổ điểm'}
          </button>
        </div>
      </div>

      {/* Khung chỉnh trọng số điểm */}
      {showWeightEditor && !isLocked && (
        <div className="p-3 border-bottom bg-white">
          <div className="row g-2 align-items-end" style={{ fontSize: '13px' }}>
            <div className="col-6 col-md-2">
              <label className="form-label mb-1 text-secondary">Chuyên cần (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                className="form-control form-control-sm rounded-1"
                value={weightPct.attendance}
                onChange={(e) => setWeightPct({ ...weightPct, attendance: e.target.value })}
              />
            </div>
            <div className="col-6 col-md-2">
              <label className="form-label mb-1 text-secondary">Thành phần (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                className="form-control form-control-sm rounded-1"
                value={weightPct.component}
                onChange={(e) => setWeightPct({ ...weightPct, component: e.target.value })}
              />
            </div>
            <div className="col-6 col-md-2">
              <label className="form-label mb-1 text-secondary">Giữa kỳ (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                className="form-control form-control-sm rounded-1"
                value={weightPct.midterm}
                onChange={(e) => setWeightPct({ ...weightPct, midterm: e.target.value })}
              />
            </div>
            <div className="col-6 col-md-2">
              <label className="form-label mb-1 text-secondary">Cuối kỳ (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                className="form-control form-control-sm rounded-1"
                value={weightPct.final}
                onChange={(e) => setWeightPct({ ...weightPct, final: e.target.value })}
              />
            </div>
            <div className="col-12 col-md-4 d-flex gap-2">
              <button
                type="button"
                className="btn btn-sm btn-dark rounded-1 px-3"
                onClick={handleSaveWeights}
                disabled={savingWeights}
              >
                {savingWeights ? 'Đang lưu...' : 'Áp dụng trọng số'}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-light border rounded-1"
                onClick={() => setShowWeightEditor(false)}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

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
                  <th className="ps-4" style={{ width: '50px' }}>STT</th>
                  <th style={{ width: '110px' }}>Mã HS</th>
                  <th style={{ minWidth: '165px' }}>Họ và tên</th>
                  <th style={{ width: '125px' }}>
                    Chuyên cần ({Math.round(activeWeights.attendanceWeight * 100)}%)
                  </th>
                  <th style={{ width: '125px' }}>
                    Thành phần ({Math.round(activeWeights.componentWeight * 100)}%)
                  </th>
                  <th style={{ width: '120px' }}>
                    Giữa kỳ ({Math.round(activeWeights.midtermWeight * 100)}%)
                  </th>
                  <th style={{ width: '120px' }}>
                    Cuối kỳ ({Math.round(activeWeights.finalWeight * 100)}%)
                  </th>
                  <th style={{ width: '95px' }}>Điểm TB</th>
                  <th style={{ width: '120px' }}>Xếp loại</th>
                  <th className="pe-4" style={{ minWidth: '190px' }}>Nhận xét</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan="10" className="text-center text-secondary py-4">
                      Không có học sinh nào trong lớp này.
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((student, index) => {
                    const avg = computeWeightedAverage(student, activeWeights);
                    const rank = getAcademicRank(avg);

                    return (
                      <tr key={student.studentId}>
                        <td className="ps-4 text-secondary">{index + 1}</td>
                        <td className="fw-medium">{student.studentId}</td>
                        <td>
                          <div className="fw-semibold text-dark">{student.studentName}</div>
                          {student.attendanceRate !== null && (
                            <div className="text-secondary" style={{ fontSize: '11px' }}>
                              Điểm danh: {student.attendanceRate}% ({student.presentCount}/{student.totalSchedules})
                            </div>
                          )}
                        </td>
                        <td>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="10"
                            disabled={isLocked}
                            className="form-control form-control-sm rounded-1"
                            placeholder="Tự động"
                            value={student.attendanceScore}
                            onChange={(e) =>
                              handleFieldChange(student.studentId, 'attendanceScore', e.target.value)
                            }
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="10"
                            disabled={isLocked}
                            className="form-control form-control-sm rounded-1"
                            placeholder="0.0 - 10"
                            value={student.componentScore}
                            onChange={(e) =>
                              handleFieldChange(student.studentId, 'componentScore', e.target.value)
                            }
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="10"
                            disabled={isLocked}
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
                            disabled={isLocked}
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
                            disabled={isLocked}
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

          {records.length > 0 && !isLocked && (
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