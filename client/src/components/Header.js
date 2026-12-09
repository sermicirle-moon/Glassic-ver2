import Link from 'next/link';
import { isAdminRole } from '../utils/roles';

export default ({ currentUser }) => {
  const adminUser = isAdminRole(currentUser?.role);

  const links = [
    !currentUser && { label: 'Đăng nhập', href: '/auth/signin' },
    currentUser && adminUser && { label: 'Lớp học', href: '/?tab=classes' },
    currentUser && adminUser && { label: 'Giáo viên', href: '/?tab=teachers' },
    currentUser && adminUser && { label: 'Học sinh', href: '/?tab=students' },
    currentUser && currentUser.role === 'TEACHER' && { label: 'Lớp của tôi', href: '/' },
    currentUser && currentUser.role === 'STUDENT' && { label: 'Thời khóa biểu', href: '/?tab=schedule' },
    currentUser && currentUser.role === 'STUDENT' && { label: 'Lớp học', href: '/?tab=my-class' },
    currentUser && currentUser.role === 'STUDENT' && { label: 'Điểm danh', href: '/?tab=attendance' },
    currentUser && { label: 'Đăng xuất', href: '/auth/signout' },
  ]
    .filter((linkConfig) => linkConfig)
    .map(({ label, href }) => {
      const isSignout = href === '/auth/signout';
      return (
        <li key={href} className="nav-item">
          <Link
            href={href}
            className={`nav-link px-3 ${isSignout ? 'text-danger' : 'text-dark'}`}
            style={{ fontSize: '14px', fontWeight: 500 }}
          >
            {label}
          </Link>
        </li>
      );
    });

  return (
    <nav className="navbar navbar-expand-lg bg-white border-bottom px-4 py-2">
      <div className="container-fluid px-0">
        <Link
          href="/"
          className="navbar-brand fw-bold text-dark text-uppercase tracking-wider"
          style={{ letterSpacing: '1px', fontSize: '18px' }}
        >
          Glassic
        </Link>

        <div className="d-flex align-items-center">
          {currentUser && (
            <div className="me-3 small text-secondary">
              <span className="badge text-bg-light border me-2 rounded-1 fw-normal">
                {currentUser.role}
              </span>
              <span>{currentUser.username}</span>
            </div>
          )}
          <ul className="navbar-nav d-flex flex-row gap-1">{links}</ul>
        </div>
      </div>
    </nav>
  );
};
