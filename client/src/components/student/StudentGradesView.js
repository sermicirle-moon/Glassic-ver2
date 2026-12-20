import React, { useState, useEffect } from 'react';
import axios from 'axios';

const getClassificationBadge = (classification, score) => {
  const label =
    classification ||
    (score === null || score === undefined
      ? null
      : score >= 9.0
      ? 'Xuất sắc'
      : score >= 8.0
      ? 'Giỏi'
      : score >= 6.5
      ? 'Khá'
      : score >= 5.0
      ? 'Trung bình'
      : 'Yếu');

  if (!label) return { label: 'Chưa xếp loại', cls: 'text-bg-light border text-secondary' };
  if (label === 'Xuất sắc') return { label, cls: 'text-bg-dark' };
  if (label === 'Giỏi') return { label, cls: 'text-bg-success' };
  if (label === 'Khá') return { label, cls: 'text-bg-primary' };
  if (label === 'Trung bình') return { label, cls: 'text-bg-warning' };
  return { label, cls: 'text-bg-danger' };
};

const formatScore = (val) => {
  if (val === null || val === undefined) return '—';
  return Number(val).toFixed(2);
};

const formatPercent = (w) => {
  if (w === null || w === undefined) return '0%';
  return `${Math.round(Number(w) * 100)}%`;
};

const formatDateTime = (dStr) => {
  if (!dStr) return '—';
  return new Date(dStr).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const StudentGradesView = ({ activeClass }) => {
  const [grades, setGrades] = useState([]);
  const [summary, setSummary] = useState({
    totalClasses: 0,
    gradedClasses: 0,
    overallAverage: null,
    overallClassification: null,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchGrades = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await axios.get('/api/users/students/me/grades');
      setGrades(res.data?.grades || []);
      setSummary(
        res.data?.summary || {
          totalClasses: 0,
          gradedClasses: 0,
          overallAverage: null,
          overallClassification: null,
        }
      );
    } catch (err) {
      console.error('Lỗi tải bảng điểm:', err);
      setError('Không thể tải kết quả học tập. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGrades();
  }, []);

  const overallRank = getClassificationBadge(summary.overallClassification, summary.overallAverage);

  return (
    <div className="d-flex flex-column gap-3">
      {/* Header & Thống kê */}
      <div className="card border rounded-1 p-3 bg-white">
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2 mb-3">
          <div>
            <h5 className="fw-bold text-dark mb-0">Kết Quả Học Tập & Bảng Điểm</h5>
            <small className="text-secondary">
              Đồng bộ 4 đầu điểm (Chuyên cần, Thành phần, Giữa kỳ, Cuối kỳ) theo trọng số giáo viên cấu hình cho từng lớp
            </small>
          </div>
          <button
            type="button"
            onClick={fetchGrades}
            className="btn btn-outline-secondary btn-sm rounded-1 px-3"
            style={{ fontSize: '12px' }}
          >
            Làm mới
          </button>
        </div>

        <div className="row g-2">
          <div className="col-12 col-md-4">
            <div className="p-2 border rounded-1 bg-light text-center">
              <div className="text-secondary small fw-semibold" style={{ fontSize: '11px' }}>
                ĐIỂM TRUNG BÌNH CHUNG
              </div>
              <div className="fs-4 fw-bold text-primary">
                {summary.overallAverage !== null ? summary.overallAverage.toFixed(2) : '--'}
              </div>
            </div>
          </div>
          <div className="col-6 col-md-4">
            <div className="p-2 border rounded-1 bg-light text-center">
              <div className="text-secondary small fw-semibold" style={{ fontSize: '11px' }}>
                XẾP LOẠI HỌC LỰC
              </div>
              <div className="mt-1">
                <span className={`badge ${overallRank.cls} rounded-1 px-3 py-1`} style={{ fontSize: '13px' }}>
                  {overallRank.label}
                </span>
              </div>
            </div>
          </div>
          <div className="col-6 col-md-4">
            <div className="p-2 border rounded-1 bg-light text-center">
              <div className="text-secondary small fw-semibold" style={{ fontSize: '11px' }}>
                LỚP ĐÃ CÓ ĐIỂM TỔNG KẾT
              </div>
              <div className="fs-4 fw-bold text-dark">
                {summary.gradedClasses} / {summary.totalClasses}
              </div>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger border rounded-1 py-2 px-3 small mb-0">{error}</div>
      )}

      {/* Bảng điểm chi tiết */}
      <div className="card border rounded-1 bg-white">
        <div className="p-3 border-bottom d-flex justify-content-between align-items-center flex-wrap gap-2">
          <h6 className="fw-bold text-dark mb-0" style={{ fontSize: '14px' }}>
            Chi Tiết Điểm Theo Lớp Học
          </h6>
          {activeClass && (
            <span className="text-secondary small" style={{ fontSize: '12px' }}>
              Lớp đang chọn: <strong>{activeClass.className}</strong>
            </span>
          )}
        </div>

        <div className="table-responsive">
          <table className="table table-sm table-hover align-middle mb-0" style={{ fontSize: '12.5px' }}>
            <thead className="table-light">
              <tr className="text-secondary" style={{ fontSize: '11px' }}>
                <th className="py-2 ps-3">LỚP HỌC</th>
                <th className="py-2">GIÁO VIÊN</th>
                <th className="py-2 text-center">CHUYÊN CẦN</th>
                <th className="py-2 text-center">THÀNH PHẦN</th>
                <th className="py-2 text-center">GIỮA KỲ</th>
                <th className="py-2 text-center">CUỐI KỲ</th>
                <th className="py-2 text-center">TỔNG KẾT</th>
                <th className="py-2 text-center">XẾP LOẠI</th>
                <th className="py-2">NHẬN XÉT</th>
                <th className="py-2 text-end pe-3">CẬP NHẬT</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="10" className="text-center py-4 text-muted">
                    Đang tải bảng điểm...
                  </td>
                </tr>
              ) : grades.length === 0 ? (
                <tr>
                  <td colSpan="10" className="text-center py-4 text-muted">
                    Bạn chưa có dữ liệu điểm nào trong hệ thống.
                  </td>
                </tr>
              ) : (
                grades.map((item) => {
                  const rank = getClassificationBadge(item.classification, item.averageScore);
                  const isCurrent = activeClass && item.classId === activeClass.classId;
                  const w = item.weights || {
                    attendanceWeight: 0.1,
                    componentWeight: 0.2,
                    midtermWeight: 0.3,
                    finalWeight: 0.4,
                  };

                  return (
                    <tr key={item.classId} className={isCurrent ? 'table-active' : ''}>
                      <td className="ps-3">
                        <div className="fw-semibold text-dark d-flex align-items-center gap-1 flex-wrap">
                          <span>{item.className}</span>
                          {item.isGradeLocked && (
                            <span className="badge text-bg-secondary rounded-1" style={{ fontSize: '10px' }}>
                              🔒 Đã chốt
                            </span>
                          )}
                        </div>
                        <div className="text-muted" style={{ fontSize: '10.5px' }}>
                          {item.classId} • {item.grade} • Tỷ trọng:{' '}
                          {formatPercent(w.attendanceWeight)}/{formatPercent(w.componentWeight)}/
                          {formatPercent(w.midtermWeight)}/{formatPercent(w.finalWeight)}
                        </div>
                      </td>
                      <td className="text-secondary">{item.homeroomTeacherName}</td>
                      <td className="text-center font-monospace">
                        {formatScore(item.attendanceScore)}
                      </td>
                      <td className="text-center font-monospace">
                        {formatScore(item.componentScore)}
                      </td>
                      <td className="text-center font-monospace fw-semibold">
                        {formatScore(item.midtermScore)}
                      </td>
                      <td className="text-center font-monospace fw-semibold">
                        {formatScore(item.finalScore)}
                      </td>
                      <td className="text-center font-monospace fw-bold text-primary">
                        {formatScore(item.averageScore)}
                      </td>
                      <td className="text-center">
                        <span className={`badge ${rank.cls} rounded-1`}>{rank.label}</span>
                      </td>
                      <td className="text-secondary" style={{ maxWidth: '200px' }}>
                        {item.comment || <span className="text-muted fst-italic">Chưa có</span>}
                      </td>
                      <td className="text-end pe-3 text-muted" style={{ fontSize: '11px' }}>
                        {formatDateTime(item.updatedAt)}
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

export default StudentGradesView;
