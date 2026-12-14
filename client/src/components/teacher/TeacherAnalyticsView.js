import React, { useState, useEffect } from 'react';
import axios from 'axios';

const RISK_BADGE_MAP = {
  HIGH: {
    label: 'Nguy cơ rớt cao',
    className: 'bg-light text-danger border-danger-subtle',
    barColor: '#dc3545',
  },
  MEDIUM: {
    label: 'Cần theo dõi',
    className: 'bg-light text-warning border-warning-subtle',
    barColor: '#ffc107',
  },
  LOW: {
    label: 'An toàn (Đậu)',
    className: 'bg-light text-success border-success-subtle',
    barColor: '#198754',
  },
};

const TeacherAnalyticsView = () => {
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [loadingClasses, setLoadingClasses] = useState(true);

  const [analytics, setAnalytics] = useState(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [error, setError] = useState('');

  const [riskFilter, setRiskFilter] = useState('ALL'); // ALL | AT_RISK | HIGH | LOW
  const [searchTerm, setSearchTerm] = useState('');

  // 1. Tải danh sách lớp phụ trách
  useEffect(() => {
    const fetchClasses = async () => {
      try {
        const { data } = await axios.get('/api/users/teachers/me/classes');
        setClasses(data || []);
        if (data && data.length > 0) {
          // Ưu tiên chọn lớp kiểm thử 12 tuần nếu có để tiện xem ngay kết quả
          const testClass = data.find((c) => c.classId === 'ML_TEST_12W');
          setSelectedClassId(testClass ? testClass.classId : data[0].classId);
        }
      } catch (err) {
        setError('Không thể tải danh sách lớp học.');
      } finally {
        setLoadingClasses(false);
      }
    };

    fetchClasses();
  }, []);

  // 2. Tải dữ liệu thống kê & dự đoán AI khi đổi lớp
  useEffect(() => {
    if (!selectedClassId) return;

    const fetchAnalytics = async () => {
      setLoadingAnalytics(true);
      setError('');
      try {
        const { data } = await axios.get(
          `/api/users/teachers/me/classes/${selectedClassId}/analytics`
        );
        setAnalytics(data);
      } catch (err) {
        setError('Không thể tải dữ liệu phân tích và dự đoán của lớp này.');
      } finally {
        setLoadingAnalytics(false);
      }
    };

    fetchAnalytics();
  }, [selectedClassId]);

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
          Báo cáo thống kê & Cảnh báo sớm
        </h5>
        <p className="text-secondary mb-0" style={{ fontSize: '14px' }}>
          Bạn chưa được phân công phụ trách lớp học nào.
        </p>
      </div>
    );
  }

  const kpis = analytics?.kpis || {};
  const scoreDistribution = analytics?.charts?.scoreDistribution || [];
  const weeklyTrend = analytics?.charts?.weeklyAttendanceTrend || [];
  const students = analytics?.students || [];

  const maxDistCount = Math.max(...scoreDistribution.map((d) => d.count), 1);

  const filteredStudents = students.filter((st) => {
    if (riskFilter === 'AT_RISK' && !st.isAtRisk) return false;
    if (riskFilter === 'HIGH' && st.riskLevel !== 'HIGH') return false;
    if (riskFilter === 'LOW' && st.riskLevel !== 'LOW') return false;

    const kw = searchTerm.toLowerCase().trim();
    if (!kw) return true;
    return (
      String(st.studentId).toLowerCase().includes(kw) ||
      String(st.studentName).toLowerCase().includes(kw)
    );
  });

  return (
    <div className="d-flex flex-column gap-4">
      {/* Thanh tiêu đề & Bộ chọn lớp */}
      <div className="card border rounded-1 bg-white p-4">
        <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3">
          <div>
            <div className="d-flex align-items-center gap-2 mb-1">
              <h5 className="fw-semibold mb-0" style={{ fontSize: '17px' }}>
                Báo cáo thống kê & Dự đoán kết quả học tập (12 tuần)
              </h5>
              {classes.find((c) => c.classId === selectedClassId)?.status === 'COMPLETED' && (
                <span className="badge rounded-1 text-bg-secondary fw-medium">
                  Đã hoàn thành
                </span>
              )}
              {analytics && (
                <span
                  className={`badge rounded-1 border fw-medium ${
                    analytics.mlServiceOnline
                      ? 'bg-light text-success border-success-subtle'
                      : 'bg-light text-secondary'
                  }`}
                >
                  {analytics.mlServiceOnline
                    ? `XGBoost AI Online (Ngưỡng ${analytics.threshold}%)`
                    : 'Chế độ đánh giá dự phòng'}
                </span>
              )}
            </div>
            <div className="text-secondary" style={{ fontSize: '13px' }}>
              Phân tích hành vi tương tác bài đăng, chuyên cần và điểm số 12 tuần đầu để cảnh báo sớm nguy cơ rớt môn
            </div>
          </div>

          <div style={{ minWidth: '250px' }}>
            <select
              className="form-select rounded-1"
              style={{ fontSize: '14px' }}
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
            >
              {classes.map((cls) => (
                <option key={cls.classId} value={cls.classId}>
                  {cls.className} ({cls.classId}){cls.status === 'COMPLETED' ? ' — Đã hoàn thành' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger rounded-1 py-2 px-3 small mb-0">
          {error}
        </div>
      )}

      {loadingAnalytics || !analytics ? (
        <div className="card border rounded-1 bg-white p-4">
          <div className="text-secondary small">Đang tổng hợp dữ liệu 12 tuần và chạy mô hình dự đoán...</div>
        </div>
      ) : (
        <>
          {/* Hàng 4 thẻ KPI tổng quan */}
          <div className="row g-3">
            <div className="col-6 col-xl-3">
              <div className="card border rounded-1 bg-white p-3 h-100">
                <div className="text-secondary mb-1" style={{ fontSize: '13px' }}>
                  Sĩ số lớp học
                </div>
                <div className="fw-bold text-dark" style={{ fontSize: '24px' }}>
                  {kpis.totalStudents ?? 0}
                </div>
                <div className="text-secondary mt-1" style={{ fontSize: '12px' }}>
                  Học sinh đang theo học
                </div>
              </div>
            </div>

            <div className="col-6 col-xl-3">
              <div className="card border rounded-1 bg-white p-3 h-100">
                <div className="text-secondary mb-1" style={{ fontSize: '13px' }}>
                  Chuyên cần trung bình
                </div>
                <div className="fw-bold text-dark" style={{ fontSize: '24px' }}>
                  {kpis.avgAttendanceRate !== null && kpis.avgAttendanceRate !== undefined
                    ? `${kpis.avgAttendanceRate}%`
                    : '—'}
                </div>
                <div className="text-secondary mt-1" style={{ fontSize: '12px' }}>
                  Tính trên các buổi đã điểm danh
                </div>
              </div>
            </div>

            <div className="col-6 col-xl-3">
              <div className="card border rounded-1 bg-white p-3 h-100">
                <div className="text-secondary mb-1" style={{ fontSize: '13px' }}>
                  Điểm giữa kỳ trung bình
                </div>
                <div className="fw-bold text-dark" style={{ fontSize: '24px' }}>
                  {kpis.avgMidtermScore !== null && kpis.avgMidtermScore !== undefined
                    ? kpis.avgMidtermScore.toFixed(2)
                    : '—'}
                </div>
                <div className="text-secondary mt-1" style={{ fontSize: '12px' }}>
                  Thang điểm 10
                </div>
              </div>
            </div>

            <div className="col-6 col-xl-3">
              <div className="card border rounded-1 bg-white p-3 h-100">
                <div className="text-secondary mb-1" style={{ fontSize: '13px' }}>
                  Cảnh báo nguy cơ rớt
                </div>
                <div className="fw-bold text-danger" style={{ fontSize: '24px' }}>
                  {kpis.atRiskCount ?? 0} / {kpis.totalStudents ?? 0}
                </div>
                <div className="text-secondary mt-1" style={{ fontSize: '12px' }}>
                  Cao: {kpis.highRiskCount ?? 0} • Theo dõi: {kpis.mediumRiskCount ?? 0} ({kpis.atRiskRate ?? 0}%)
                </div>
              </div>
            </div>
          </div>

          {/* Khu vực 2 biểu đồ: Phổ điểm & Chuyên cần theo tuần */}
          <div className="row g-3">
            <div className="col-12 col-lg-5">
              <div className="card border rounded-1 bg-white p-4 h-100">
                <h6 className="fw-semibold mb-3" style={{ fontSize: '15px' }}>
                  Phổ điểm xếp loại học lực
                </h6>
                <div className="d-flex flex-column gap-3">
                  {scoreDistribution.map((item) => {
                    const widthPct = Math.round((item.count / maxDistCount) * 100);
                    return (
                      <div key={item.label}>
                        <div className="d-flex justify-content-between mb-1" style={{ fontSize: '13px' }}>
                          <span className="text-dark fw-medium">{item.label}</span>
                          <span className="text-secondary">{item.count} HS</span>
                        </div>
                        <div className="progress rounded-1" style={{ height: '8px', backgroundColor: '#f1f3f5' }}>
                          <div
                            className="progress-bar bg-dark"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="col-12 col-lg-7">
              <div className="card border rounded-1 bg-white p-4 h-100">
                <h6 className="fw-semibold mb-3" style={{ fontSize: '15px' }}>
                  Tỷ lệ tham gia lớp học theo tuần (12 tuần đầu)
                </h6>
                {weeklyTrend.length === 0 ? (
                  <div className="text-secondary small">Chưa có dữ liệu điểm danh theo tuần.</div>
                ) : (
                  <div className="d-flex align-items-end gap-2 pt-3" style={{ height: '190px' }}>
                    {weeklyTrend.map((w) => (
                      <div
                        key={w.week}
                        className="flex-fill d-flex flex-column align-items-center h-100 justify-content-end"
                        title={`Tuần ${w.week}: ${w.attendanceRate}% có mặt (${w.present} có mặt, ${w.absent} vắng)`}
                      >
                        <div className="text-secondary mb-1" style={{ fontSize: '11px' }}>
                          {Math.round(w.attendanceRate)}%
                        </div>
                        <div
                          className="w-100 rounded-top-1"
                          style={{
                            height: `${Math.max(w.attendanceRate, 4)}%`,
                            maxHeight: '130px',
                            backgroundColor: w.attendanceRate >= 75 ? '#212529' : '#dc3545',
                            transition: 'height 0.2s ease',
                          }}
                        />
                        <div className="text-secondary mt-1 fw-medium" style={{ fontSize: '11px' }}>
                          T{w.week}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Bảng dự đoán Đậu / Rớt từng học sinh */}
          <div className="card border rounded-1 bg-white">
            <div className="p-4 border-bottom d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3">
              <div>
                <h6 className="fw-semibold mb-1" style={{ fontSize: '15px' }}>
                  Danh sách dự đoán kết quả Đậu / Rớt & Yếu tố cảnh báo
                </h6>
                <div className="text-secondary" style={{ fontSize: '13px' }}>
                  Sắp xếp theo xác suất rớt môn từ cao xuống thấp để ưu tiên hỗ trợ kịp thời
                </div>
              </div>

              <div className="d-flex flex-wrap gap-2">
                <div className="btn-group btn-group-sm" role="group">
                  <button
                    type="button"
                    className={`btn rounded-start-1 ${riskFilter === 'ALL' ? 'btn-dark' : 'btn-outline-dark'}`}
                    onClick={() => setRiskFilter('ALL')}
                  >
                    Tất cả ({students.length})
                  </button>
                  <button
                    type="button"
                    className={`btn ${riskFilter === 'AT_RISK' ? 'btn-dark' : 'btn-outline-dark'}`}
                    onClick={() => setRiskFilter('AT_RISK')}
                  >
                    Nguy cơ rớt ({kpis.atRiskCount ?? 0})
                  </button>
                  <button
                    type="button"
                    className={`btn rounded-end-1 ${riskFilter === 'LOW' ? 'btn-dark' : 'btn-outline-dark'}`}
                    onClick={() => setRiskFilter('LOW')}
                  >
                    An toàn ({students.length - (kpis.atRiskCount ?? 0)})
                  </button>
                </div>

                <input
                  type="text"
                  className="form-control form-control-sm rounded-1"
                  style={{ width: '200px' }}
                  placeholder="Tìm mã hoặc tên HS..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>

            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0" style={{ fontSize: '14px' }}>
                <thead className="table-light">
                  <tr>
                    <th className="ps-4" style={{ width: '105px' }}>Mã HS</th>
                    <th style={{ minWidth: '165px' }}>Họ và tên</th>
                    <th style={{ width: '115px' }}>Chuyên cần</th>
                    <th style={{ width: '145px' }}>Tương tác 12 tuần</th>
                    <th style={{ width: '115px' }}>Điểm GK / TB</th>
                    <th style={{ width: '150px' }}>Xác suất Rớt</th>
                    <th style={{ width: '145px' }}>Dự đoán</th>
                    <th className="pe-4" style={{ minWidth: '210px' }}>Yếu tố rủi ro chính</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="text-center text-secondary py-4">
                        Không có học sinh nào phù hợp với bộ lọc hiện tại.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((st) => {
                      const badge = RISK_BADGE_MAP[st.riskLevel] || RISK_BADGE_MAP.LOW;
                      const maxClick = Math.max(...(st.weeklyClicks || [1]), 1);

                      return (
                        <tr key={st.studentId}>
                          <td className="ps-4 fw-medium">{st.studentId}</td>
                          <td className="fw-semibold text-dark">{st.studentName}</td>
                          <td>
                            {st.attendanceRate !== null ? (
                              <div>
                                <span className="fw-medium">{st.attendanceRate}%</span>
                                <div className="text-secondary" style={{ fontSize: '11px' }}>
                                  Vắng {st.absentCount}/{st.totalSchedules}
                                </div>
                              </div>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td>
                            <div className="d-flex align-items-end gap-1" style={{ height: '20px' }}>
                              {(st.weeklyClicks || []).map((c, idx) => (
                                <div
                                  key={idx}
                                  title={`Tuần ${idx + 1}: ${c} lượt click`}
                                  style={{
                                    width: '7px',
                                    height: `${c > 0 ? Math.max(Math.round((c / maxClick) * 20), 4) : 2}px`,
                                    backgroundColor: c > 0 ? '#212529' : '#dee2e6',
                                    borderRadius: '1px',
                                  }}
                                />
                              ))}
                            </div>
                            <div className="text-secondary mt-1" style={{ fontSize: '11px' }}>
                              {st.totalClicks} clicks ({st.activeWeeks}/12 tuần)
                            </div>
                          </td>
                          <td>
                            <div className="fw-medium">
                              GK: {st.midtermScore !== null ? st.midtermScore : '—'}
                            </div>
                            <div className="text-secondary" style={{ fontSize: '11px' }}>
                              TB: {st.averageScore !== null ? st.averageScore : '—'}
                            </div>
                          </td>
                          <td>
                            <div className="d-flex align-items-center gap-2">
                              <div
                                className="progress flex-grow-1 rounded-1"
                                style={{ height: '7px', backgroundColor: '#f1f3f5' }}
                              >
                                <div
                                  className="progress-bar"
                                  style={{
                                    width: `${st.failProbability}%`,
                                    backgroundColor: badge.barColor,
                                  }}
                                />
                              </div>
                              <span className="fw-bold" style={{ fontSize: '13px', minWidth: '42px' }}>
                                {st.failProbability}%
                              </span>
                            </div>
                          </td>
                          <td>
                            <span
                              className={`badge rounded-1 border fw-medium px-2 py-1 ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td className="pe-4">
                            {st.reasons && st.reasons.length > 0 ? (
                              <div className="d-flex flex-wrap gap-1">
                                {st.reasons.map((r, idx) => (
                                  <span
                                    key={idx}
                                    className="badge rounded-1 bg-light text-dark border fw-normal"
                                    style={{ fontSize: '11px' }}
                                  >
                                    {r}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-secondary small">Tiến độ học tập ổn định</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default TeacherAnalyticsView;