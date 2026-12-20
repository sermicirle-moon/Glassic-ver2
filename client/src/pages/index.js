import { useState, useEffect } from 'react';
import Link from 'next/link';
import axios from 'axios';
import AdminDashboard from '../components/admin/AdminDashboard';
import TeacherDashboard from '../components/teacher/TeacherDashboard';
import StudentDashboard from '../components/student/StudentDashboard';
import { isAdminRole } from '../utils/roles';

const LandingPage = ({ currentUser }) => {
  const [requiresSetup, setRequiresSetup] = useState(false);

  useEffect(() => {
    if (currentUser) return;
    let active = true;
    axios
      .get('/api/users/setup-status')
      .then(({ data }) => {
        if (active && data?.requiresSetup) {
          setRequiresSetup(true);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [currentUser]);

  // 1. Trường hợp CHƯA ĐĂNG NHẬP
  if (!currentUser) {
    return (
      <div className="container py-5" style={{ maxWidth: '880px' }}>
        <div
          className="card p-4 p-md-5 mb-4 text-center"
          style={{
            background: 'linear-gradient(135deg, #F5FAFF 0%, #FFFFFF 60%, #EAF4FC 100%)',
          }}
        >
          <div className="d-flex justify-content-center mb-3">
            <span className="gl-icon-box" style={{ width: '56px', height: '56px', borderRadius: '16px' }}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                <path d="M6 12v5c3 3 9 3 12 0v-5" />
              </svg>
            </span>
          </div>
          <h2 className="fw-bold text-dark mb-2" style={{ letterSpacing: '-0.02em' }}>
            Hệ Thống Quản Lý Giáo Dục Glassic
          </h2>
          <p className="text-secondary mb-4 mx-auto" style={{ maxWidth: '540px', fontSize: '14.5px' }}>
            Nền tảng quản trị phân hệ Lớp học, Giáo viên, Học sinh, Báo cáo thống kê AI và Thanh toán học phí VietQR dành cho nhà trường.
          </p>
          <div className="d-flex justify-content-center gap-2 flex-wrap">
            <Link href="/auth/signin" className="btn btn-dark px-4 py-2">
              Đăng Nhập Hệ Thống
            </Link>
            {requiresSetup && (
              <Link href="/auth/signup" className="btn btn-outline-secondary px-4 py-2">
                Khởi Tạo Super Admin
              </Link>
            )}
          </div>
        </div>

        <div className="row g-3">
          <div className="col-md-4">
            <div className="card h-100 p-4">
              <div className="gl-icon-box mb-3">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </div>
              <div className="fw-bold text-dark mb-1" style={{ fontSize: '15px' }}>Quản Trị Viên</div>
              <p className="text-secondary small mb-0">
                Toàn quyền phân lớp, xếp lịch học, quản lý nhân sự, học viên và hóa đơn học phí VietQR.
              </p>
            </div>
          </div>
          <div className="col-md-4">
            <div className="card h-100 p-4">
              <div className="gl-icon-box mb-3">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                </svg>
              </div>
              <div className="fw-bold text-dark mb-1" style={{ fontSize: '15px' }}>Giảng Viên</div>
              <p className="text-secondary small mb-0">
                Điểm danh, quản lý bài đăng, sổ điểm 4 đầu điểm có trọng số và báo cáo thống kê học tập.
              </p>
            </div>
          </div>
          <div className="col-md-4">
            <div className="card h-100 p-4">
              <div className="gl-icon-box mb-3">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="8" r="6" />
                  <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
                </svg>
              </div>
              <div className="fw-bold text-dark mb-1" style={{ fontSize: '15px' }}>Học Viên</div>
              <p className="text-secondary small mb-0">
                Tra cứu tổng quan, thời khóa biểu, bảng điểm, tài liệu bài tập và thanh toán học phí qua QR.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. MÀN HÌNH CHÍNH DÀNH CHO ADMIN / SUPER_ADMIN
  if (isAdminRole(currentUser.role)) {
    return <AdminDashboard currentUser={currentUser} />;
  }

  // 3. MÀN HÌNH CHÍNH DÀNH CHO GIÁO VIÊN
  if (currentUser.role === 'TEACHER') {
    return <TeacherDashboard currentUser={currentUser} />;
  }

  // 4. MÀN HÌNH CHÍNH DÀNH CHO HỌC SINH
  if (currentUser.role === 'STUDENT') {
    return <StudentDashboard currentUser={currentUser} />;
  }

  return (
    <div className="container py-5" style={{ maxWidth: '650px' }}>
      <div className="card border rounded-1 p-4 bg-white text-center">
        <div className="text-secondary small mb-1">Tài khoản cá nhân</div>
        <h4 className="fw-bold mb-1">{currentUser.username}</h4>
        <div className="small text-muted mb-3">
          Vai trò: <span className="fw-semibold text-dark">{currentUser.role}</span> | UserID: <code>{currentUser.userId}</code>
        </div>
        <div className="alert alert-light border rounded-1 small text-secondary mb-0">
          Tài khoản đã đăng nhập thành công vào hệ thống. Các tính năng chuyên biệt của phân hệ đang được đồng bộ.
        </div>
      </div>
    </div>
  );
};

export default LandingPage;
