import Link from 'next/link';
import { isAdminRole } from '../utils/roles';

const ROLE_LABEL = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Quản trị viên',
  TEACHER: 'Giảng viên',
  STUDENT: 'Học viên',
};

const Header = ({ currentUser }) => {
  const adminUser = isAdminRole(currentUser?.role);

  const links = [
    !currentUser && { label: 'Đăng nhập', href: '/auth/signin', variant: 'primary' },
    currentUser && adminUser && { label: 'Lớp học', href: '/?tab=classes' },
    currentUser && adminUser && { label: 'Học sinh', href: '/?tab=students' },
    currentUser && adminUser && { label: 'Hóa đơn', href: '/?tab=invoices' },
    currentUser && currentUser.role === 'TEACHER' && { label: 'Lớp của tôi', href: '/?tab=classes' },
    currentUser && currentUser.role === 'STUDENT' && { label: 'Tổng quan', href: '/?tab=overview' },
    currentUser && currentUser.role === 'STUDENT' && { label: 'Thời khóa biểu', href: '/?tab=schedule' },
    currentUser && currentUser.role === 'STUDENT' && { label: 'Học phí QR', href: '/?tab=billing' },
    currentUser && { label: 'Đăng xuất', href: '/auth/signout', variant: 'danger' },
  ].filter(Boolean);

  return (
    <nav className="navbar navbar-expand-lg gl-navbar px-3 px-md-4 py-2">
      <div className="container-fluid px-0 d-flex align-items-center justify-content-between gap-2">
        <Link href="/" className="navbar-brand d-flex align-items-center gap-2 text-decoration-none py-1">
          <span className="gl-brand-mark" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
              <path d="M6 12v5c3 3 9 3 12 0v-5" />
            </svg>
          </span>
          <span className="gl-brand-text">Glassic</span>
        </Link>

        <div className="d-flex align-items-center gap-2 flex-wrap justify-content-end">
          {currentUser && (
            <div className="gl-user-chip d-none d-sm-inline-flex">
              <span className="gl-user-role-pill">
                {ROLE_LABEL[currentUser.role] || currentUser.role}
              </span>
              <span>{currentUser.username}</span>
            </div>
          )}

          <ul className="navbar-nav d-flex flex-row align-items-center gap-1 flex-wrap mb-0">
            {links.map(({ label, href, variant }) => (
              <li key={href} className="nav-item">
                <Link
                  href={href}
                  className={`gl-nav-link ${
                    variant === 'danger' ? 'is-danger' : variant === 'primary' ? 'is-primary' : ''
                  }`}
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </nav>
  );
};

export default Header;
