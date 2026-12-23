import React, { useState, useEffect } from 'react';
import axios from 'axios';

const formatTimeShort = (dStr) => {
  if (!dStr) return '';
  const d = new Date(dStr);
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false });
};

const formatDateShort = (dStr) => {
  if (!dStr) return '';
  const d = new Date(dStr);
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const formatCurrency = (amount) => {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount || 0);
};

const POST_CATEGORY_LABELS = {
  ANNOUNCEMENT: { label: 'Thông báo', cls: 'text-bg-primary' },
  MATERIAL: { label: 'Tài liệu', cls: 'text-bg-info' },
  ASSIGNMENT: { label: 'Bài tập', cls: 'text-bg-warning' },
};

const getRiskQuickAction = (feature) => {
  if (feature === 'weighted_average_score') {
    return { tab: 'grades', label: 'Xem bảng điểm' };
  }
  if (
    [
      'submission_rate',
      'missing_submission_count',
      'avg_days_late',
      'late_submission_count',
      'late_submission_rate',
    ].includes(feature)
  ) {
    return { tab: 'posts', label: 'Xem bài tập' };
  }
  if (
    feature === 'active_weeks' ||
    feature === 'total_clicks' ||
    feature === 'avg_clicks_active_week' ||
    /^week_\d+_clicks$/.test(feature || '')
  ) {
    return { tab: 'posts', label: 'Mở tài liệu' };
  }
  return null;
};

const StudentOverviewView = ({ student, activeClass, attendance = [], setActiveTab }) => {
  const [schedules, setSchedules] = useState([]);
  const [loadingSchedule, setLoadingSchedule] = useState(false);
  const [gradeSummary, setGradeSummary] = useState({ overallAverage: null, gradedClasses: 0, totalClasses: 0 });
  const [recentPosts, setRecentPosts] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [riskData, setRiskData] = useState(null);
  const [showRiskDetail, setShowRiskDetail] = useState(false);

  useEffect(() => {
    const fetchSchedules = async () => {
      if (!activeClass?.classId) {
        setSchedules([]);
        return;
      }
      setLoadingSchedule(true);
      try {
        const res = await axios.get('/api/users/schedules', {
          params: { classId: activeClass.classId }
        });
        setSchedules(res.data || []);
      } catch (err) {
        console.error('Lỗi lấy lịch học:', err);
      } finally {
        setLoadingSchedule(false);
      }
    };

    fetchSchedules();
  }, [activeClass?.classId]);

  // Tải cảnh báo rủi ro học tập từ mô hình XGBoost + TreeSHAP theo lớp đang xem
  useEffect(() => {
    if (!activeClass?.classId) {
      setRiskData(null);
      setShowRiskDetail(false);
      return;
    }

    let active = true;
    setRiskData(null);
    setShowRiskDetail(false);

    axios
      .get(`/api/users/students/me/classes/${activeClass.classId}/risk-warning`)
      .then((res) => {
        if (!active) return;
        const data = res.data || null;
        setRiskData(data);
        if (data?.available && data?.studentNotification?.sendWarning) {
          setShowRiskDetail(true);
        }
      })
      .catch((err) => {
        // Không làm gián đoạn trang tổng quan nếu dịch vụ ML đang tắt
        console.warn('Không tải được cảnh báo học tập:', err?.message);
      });

    return () => {
      active = false;
    };
  }, [activeClass?.classId]);

  useEffect(() => {
    const fetchActivities = async () => {
      try {
        const [gradesRes, postsRes, invoicesRes] = await Promise.all([
          axios.get('/api/users/students/me/grades').catch(() => ({ data: null })),
          axios.get('/api/users/students/me/posts').catch(() => ({ data: [] })),
          axios.get('/api/users/students/me/invoices').catch(() => ({ data: [] })),
        ]);

        if (gradesRes.data?.summary) {
          setGradeSummary(gradesRes.data.summary);
        }
        setRecentPosts((postsRes.data || []).slice(0, 4));
        setInvoices(invoicesRes.data || []);
      } catch (err) {
        console.error('Lỗi tải tổng quan hoạt động học sinh:', err);
      }
    };

    fetchActivities();
  }, []);

  // Tìm buổi học tiếp theo
  const now = new Date();
  const upcomingSchedules = schedules
    .filter((s) => new Date(s.endTime) >= now)
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  const nextLesson = upcomingSchedules[0] || null;

  // Lọc các buổi học hôm nay
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const todaySchedules = schedules.filter((s) => {
    const sDate = new Date(s.startTime);
    const key = `${sDate.getFullYear()}-${String(sDate.getMonth() + 1).padStart(2, '0')}-${String(sDate.getDate()).padStart(2, '0')}`;
    return key === todayStr;
  });

  // Tính thống kê điểm danh
  const totalAttendance = attendance.length;
  const presentCount = attendance.filter((a) => a.status === 'PRESENT').length;
  const excusedCount = attendance.filter((a) => a.status === 'EXCUSED').length;
  const absentCount = attendance.filter((a) => a.status === 'ABSENT').length;
  const attendanceRate = totalAttendance > 0 ? Math.round((presentCount / totalAttendance) * 100) : 100;

  // Tính thống kê hóa đơn
  const unpaidInvoices = invoices.filter((inv) => inv.status === 'UNPAID');
  const pendingInvoices = invoices.filter((inv) => inv.status === 'PENDING_CONFIRMATION');
  const unpaidTotal = unpaidInvoices.reduce((sum, inv) => sum + (inv.amount || 0), 0);

  // Dữ liệu thông báo từ mô hình ML (chỉ hiển thị khi backend trả available = true)
  const riskNotification = riskData?.available ? riskData?.studentNotification : null;
  const hasRiskWarning = Boolean(riskNotification?.sendWarning);
  const isHighRisk = riskData?.riskLevel === 'HIGH';
  const riskItems = riskNotification?.items || [];

  return (
    <div className="d-flex flex-column gap-3">
      {/* Thẻ chào mừng, Thông tin học sinh & Cảnh báo học tập (ML TreeSHAP) */}
      <div className="card border rounded-1 p-3 bg-white">
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2">
          <div>
            <h5 className="fw-bold text-dark mb-1">
              Xin chào, {student?.studentName || student?.username} 👋
            </h5>
            <div className="small text-secondary">
              Mã học sinh: <strong>{student?.studentId}</strong> | Mã định danh UserID:{' '}
              <code className="text-dark bg-light px-1 border rounded-1">{student?.userId}</code>
            </div>
          </div>
          <div className="d-flex flex-wrap align-items-center gap-2">
            {riskNotification && (
              hasRiskWarning ? (
                <button
                  type="button"
                  onClick={() => setShowRiskDetail((prev) => !prev)}
                  className={`btn btn-sm rounded-1 px-2 py-1 ${isHighRisk ? 'btn-danger' : 'btn-warning text-dark'}`}
                  style={{ fontSize: '12px' }}
                >
                  {isHighRisk ? 'Cảnh báo học tập' : 'Cần chú ý tiến độ'}: {riskData.failProbability}% {showRiskDetail ? '▴' : '▾'}
                </button>
              ) : (
                <span
                  className="badge text-bg-success rounded-1 fw-normal px-2 py-1"
                  style={{ fontSize: '12px' }}
                >
                  Tiến độ ổn định ({riskData.failProbability}% rủi ro)
                </span>
              )
            )}
            {unpaidInvoices.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('billing')}
                className="btn btn-danger btn-sm rounded-1 px-2 py-1"
                style={{ fontSize: '12px' }}
              >
                {unpaidInvoices.length} hóa đơn chưa thanh toán →
              </button>
            )}
            <span className="badge text-bg-light border text-secondary rounded-1 fw-normal px-2 py-1">
              Vai trò: HỌC SINH
            </span>
          </div>
        </div>

        {/* Chi tiết cảnh báo sớm mở ngay trong thẻ chào mừng */}
        {hasRiskWarning && showRiskDetail && (
          <div className="mt-3 pt-3 border-top">
            <div
              className="rounded-1 p-3"
              role="alert"
              style={{
                backgroundColor: isHighRisk ? '#fff5f5' : '#fff9f0',
                border: `1px solid ${isHighRisk ? '#f1aeb5' : '#ffe69c'}`,
                borderLeft: `4px solid ${isHighRisk ? '#dc3545' : '#f59e0b'}`,
              }}
            >
              <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                <div>
                  <div className="fw-bold text-dark" style={{ fontSize: '13.5px' }}>
                    {riskNotification.title}
                  </div>
                  <div className="small text-secondary mt-1" style={{ fontSize: '12.5px' }}>
                    {riskNotification.message}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRiskDetail(false)}
                  className="btn btn-outline-secondary btn-sm rounded-1 px-2 py-0 flex-shrink-0"
                  style={{ fontSize: '11.5px' }}
                >
                  Thu gọn
                </button>
              </div>

              {riskItems.length > 0 ? (
                <div className="d-flex flex-column gap-2 mt-2">
                  {riskItems.map((item, idx) => {
                    const quickAction = getRiskQuickAction(item.feature);
                    return (
                      <div
                        key={`${item.feature}-${idx}`}
                        className="bg-white border rounded-1 p-2 px-3"
                      >
                        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
                          <span className="fw-semibold text-dark" style={{ fontSize: '12.5px' }}>
                            {idx + 1}. {item.label}
                          </span>
                          <div className="d-flex align-items-center gap-2">
                            {typeof item.impactPct === 'number' && item.impactPct > 0 && (
                              <span
                                className="badge rounded-1 fw-normal"
                                style={{
                                  backgroundColor: '#fee2e2',
                                  color: '#991b1b',
                                  fontSize: '11px',
                                }}
                              >
                                +{item.impactPct}% rủi ro
                              </span>
                            )}
                            {quickAction && (
                              <button
                                type="button"
                                onClick={() => setActiveTab(quickAction.tab)}
                                className="btn btn-link p-0 text-decoration-none fw-semibold"
                                style={{ fontSize: '11.5px' }}
                              >
                                {quickAction.label} →
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="text-dark" style={{ fontSize: '12.5px' }}>
                          <strong>Vấn đề:</strong> {item.issue}
                        </div>
                        <div className="mt-1" style={{ fontSize: '12.5px', color: '#0f5132' }}>
                          <strong>Cách khắc phục:</strong> {item.action}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="small text-secondary mt-2" style={{ fontSize: '12.5px' }}>
                  Hãy chủ động trao đổi với giảng viên để được tư vấn lộ trình ôn tập phù hợp.
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Lưới Thống kê 4 Thẻ */}
      <div className="row g-3">
        {/* Thẻ 1: Lớp học hiện tại */}
        <div className="col-12 col-sm-6 col-xl-3">
          <div className="card border rounded-1 p-3 bg-white h-100 d-flex flex-column">
            <div
              className="text-secondary small fw-semibold text-uppercase"
              style={{ fontSize: '11px', letterSpacing: '0.5px' }}
            >
              Lớp Học Của Tôi
            </div>
            <div className="fs-4 fw-bold text-dark my-1">
              {activeClass ? activeClass.className : 'Chưa xếp'}
            </div>
            <div className="small text-secondary mb-2" style={{ fontSize: '12px' }}>
              {activeClass ? (
                <>
                  Khối: <strong>{activeClass.grade}</strong> | Sĩ số:{' '}
                  <strong>{activeClass.currentStudentsCount || 0} HS</strong>
                </>
              ) : (
                'Chưa được phân bổ lớp học'
              )}
            </div>
            <button
              onClick={() => setActiveTab('my-class')}
              className="btn btn-link p-0 text-dark small text-decoration-none mt-auto text-start"
              style={{ fontSize: '12.5px' }}
            >
              Xem chi tiết lớp học →
            </button>
          </div>
        </div>

        {/* Thẻ 2: Kết quả học tập */}
        <div className="col-12 col-sm-6 col-xl-3">
          <div className="card border rounded-1 p-3 bg-white h-100 d-flex flex-column">
            <div
              className="text-secondary small fw-semibold text-uppercase"
              style={{ fontSize: '11px', letterSpacing: '0.5px' }}
            >
              Điểm Trung Bình
            </div>
            <div className="d-flex align-items-baseline gap-2 my-1">
              <span className="fs-4 fw-bold text-primary">
                {gradeSummary.overallAverage !== null ? gradeSummary.overallAverage.toFixed(2) : '--'}
              </span>
              <span className="small text-muted" style={{ fontSize: '12px' }}>
                / 10
              </span>
            </div>
            <div className="small text-secondary mb-2" style={{ fontSize: '12px' }}>
              Đã có điểm: <strong>{gradeSummary.gradedClasses}/{gradeSummary.totalClasses}</strong> lớp
            </div>
            <button
              onClick={() => setActiveTab('grades')}
              className="btn btn-link p-0 text-dark small text-decoration-none mt-auto text-start"
              style={{ fontSize: '12.5px' }}
            >
              Xem bảng điểm chi tiết →
            </button>
          </div>
        </div>

        {/* Thẻ 3: Tỷ lệ Chuyên cần */}
        <div className="col-12 col-sm-6 col-xl-3">
          <div className="card border rounded-1 p-3 bg-white h-100 d-flex flex-column">
            <div
              className="text-secondary small fw-semibold text-uppercase"
              style={{ fontSize: '11px', letterSpacing: '0.5px' }}
            >
              Tỷ Lệ Chuyên Cần
            </div>
            <div className="d-flex align-items-baseline gap-2 my-1">
              <span className="fs-4 fw-bold text-success">{attendanceRate}%</span>
              <span className="small text-muted" style={{ fontSize: '12px' }}>
                ({presentCount}/{totalAttendance} buổi)
              </span>
            </div>
            <div className="small text-secondary mb-2" style={{ fontSize: '12px' }}>
              Có phép: <strong>{excusedCount}</strong> | Không phép: <strong className="text-danger">{absentCount}</strong>
            </div>
            <button
              onClick={() => setActiveTab('attendance')}
              className="btn btn-link p-0 text-dark small text-decoration-none mt-auto text-start"
              style={{ fontSize: '12.5px' }}
            >
              Xem sổ điểm danh →
            </button>
          </div>
        </div>

        {/* Thẻ 4: Học phí & Hóa đơn */}
        <div className="col-12 col-sm-6 col-xl-3">
          <div className="card border rounded-1 p-3 bg-white h-100 d-flex flex-column">
            <div
              className="text-secondary small fw-semibold text-uppercase"
              style={{ fontSize: '11px', letterSpacing: '0.5px' }}
            >
              Học Phí Cần Đóng
            </div>
            <div className={`fs-5 fw-bold my-1 ${unpaidTotal > 0 ? 'text-danger' : 'text-success'}`}>
              {formatCurrency(unpaidTotal)}
            </div>
            <div className="small text-secondary mb-2" style={{ fontSize: '12px' }}>
              Chưa đóng: <strong>{unpaidInvoices.length}</strong> | Chờ xác nhận: <strong>{pendingInvoices.length}</strong>
            </div>
            <button
              onClick={() => setActiveTab('billing')}
              className="btn btn-link p-0 text-dark small text-decoration-none mt-auto text-start"
              style={{ fontSize: '12.5px' }}
            >
              Thanh toán bằng QR ngân hàng →
            </button>
          </div>
        </div>
      </div>

      {/* Buổi học kế tiếp + Thông báo mới nhất */}
      <div className="row g-3">
        <div className="col-12 col-lg-5">
          <div className="card border rounded-1 p-3 bg-white h-100 d-flex flex-column">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span
                className="text-secondary small fw-semibold text-uppercase"
                style={{ fontSize: '11px', letterSpacing: '0.5px' }}
              >
                Buổi Học Kế Tiếp
              </span>
              <button
                onClick={() => setActiveTab('schedule')}
                className="btn btn-link p-0 text-dark small text-decoration-none"
                style={{ fontSize: '12px' }}
              >
                Lịch tuần →
              </button>
            </div>
            {nextLesson ? (
              <div className="p-3 bg-light border rounded-1 mt-1">
                <div className="fw-bold text-dark mb-1" style={{ fontSize: '15px' }}>
                  {nextLesson.lessonTopic || 'Tiết học trên lớp'}
                </div>
                <div className="small text-secondary mb-1">
                  🕒 {formatTimeShort(nextLesson.startTime)} - {formatTimeShort(nextLesson.endTime)} ({formatDateShort(nextLesson.startTime)})
                </div>
                <div className="small text-secondary">
                  📍 Phòng: <strong>{nextLesson.room || 'P.Học'}</strong> | GV: <strong>{nextLesson.homeroomTeacherName || 'Chưa phân công'}</strong>
                </div>
              </div>
            ) : (
              <div className="p-3 bg-light border rounded-1 text-muted small mt-1">
                Hiện chưa có lịch học sắp tới trong hệ thống.
              </div>
            )}
          </div>
        </div>

        <div className="col-12 col-lg-7">
          <div className="card border rounded-1 p-3 bg-white h-100">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span
                className="text-secondary small fw-semibold text-uppercase"
                style={{ fontSize: '11px', letterSpacing: '0.5px' }}
              >
                Thông Báo & Bài Tập Mới Nhất
              </span>
              <button
                onClick={() => setActiveTab('posts')}
                className="btn btn-link p-0 text-dark small text-decoration-none"
                style={{ fontSize: '12px' }}
              >
                Xem tất cả →
              </button>
            </div>

            {recentPosts.length === 0 ? (
              <div className="p-3 bg-light border rounded-1 text-muted small">
                Chưa có thông báo hay tài liệu nào từ giảng viên.
              </div>
            ) : (
              <div className="d-flex flex-column gap-2">
                {recentPosts.map((post) => {
                  const cat = POST_CATEGORY_LABELS[post.category] || { label: post.category, cls: 'text-bg-secondary' };
                  return (
                    <div
                      key={post.id}
                      onClick={() => setActiveTab('posts')}
                      role="button"
                      className="p-2 border rounded-1 d-flex justify-content-between align-items-center gap-2 bg-light"
                      style={{ cursor: 'pointer' }}
                    >
                      <div className="text-truncate">
                        {post.isPinned && <span className="me-1">📌</span>}
                        <span className={`badge ${cat.cls} rounded-1 me-2`} style={{ fontSize: '10.5px' }}>
                          {cat.label}
                        </span>
                        <span className="fw-semibold text-dark small">{post.title}</span>
                      </div>
                      <span className="text-muted flex-shrink-0" style={{ fontSize: '11px' }}>
                        {formatDateShort(post.createdAt)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bảng các tiết học hôm nay */}
      <div className="card border rounded-1 bg-white">
        <div className="p-3 border-bottom d-flex justify-content-between align-items-center">
          <div>
            <h6 className="fw-bold text-dark mb-0" style={{ fontSize: '14px' }}>
              Lịch Học Hôm Nay
            </h6>
            <small className="text-secondary" style={{ fontSize: '12px' }}>
              {new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}
            </small>
          </div>
          <button
            onClick={() => setActiveTab('schedule')}
            className="btn btn-outline-dark btn-sm rounded-1 px-3"
            style={{ fontSize: '12px' }}
          >
            Thời khóa biểu đầy đủ
          </button>
        </div>

        <div className="table-responsive">
          <table className="table table-sm table-hover align-middle mb-0" style={{ fontSize: '13px' }}>
            <thead className="table-light">
              <tr className="text-secondary" style={{ fontSize: '11.5px' }}>
                <th className="py-2 ps-3">KHUNG GIỜ</th>
                <th className="py-2">CHỦ ĐỀ BÀI HỌC</th>
                <th className="py-2">PHÒNG HỌC</th>
                <th className="py-2">GIÁO VIÊN</th>
                <th className="py-2 text-end pe-3">TRẠNG THÁI</th>
              </tr>
            </thead>
            <tbody>
              {loadingSchedule ? (
                <tr>
                  <td colSpan="5" className="text-center py-4 text-muted">
                    Đang tải lịch học hôm nay...
                  </td>
                </tr>
              ) : todaySchedules.length === 0 ? (
                <tr>
                  <td colSpan="5" className="text-center py-4 text-muted">
                    Hôm nay bạn không có lịch học nào. Hãy tận dụng thời gian để ôn bài nhé!
                  </td>
                </tr>
              ) : (
                todaySchedules.map((s) => {
                  const sEnd = new Date(s.endTime);
                  const sStart = new Date(s.startTime);
                  const isDone = sEnd < now;
                  const isOngoing = sStart <= now && sEnd >= now;

                  return (
                    <tr key={s.scheduleId}>
                      <td className="ps-3 font-monospace fw-semibold text-dark">
                        {formatTimeShort(s.startTime)} - {formatTimeShort(s.endTime)}
                      </td>
                      <td className="fw-semibold text-dark">
                        {s.lessonTopic || 'Tiết học theo phân phối chương trình'}
                      </td>
                      <td>
                        <span className="badge text-bg-light border text-dark rounded-1">
                          {s.room || 'P.Học'}
                        </span>
                      </td>
                      <td className="text-secondary">
                        {s.homeroomTeacherName || 'Chưa phân công'}
                      </td>
                      <td className="text-end pe-3">
                        {isOngoing ? (
                          <span className="badge text-bg-primary rounded-1">Đang diễn ra</span>
                        ) : isDone ? (
                          <span className="badge text-bg-secondary rounded-1">Đã kết thúc</span>
                        ) : (
                          <span className="badge text-bg-light border text-secondary rounded-1">Sắp diễn ra</span>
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
    </div>
  );
};

export default StudentOverviewView;