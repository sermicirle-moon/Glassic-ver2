import React from 'react';
import { isSuperAdmin } from '../../utils/roles';

const Icons = {
  Grid: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
    </svg>
  ),
  Book: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  ),
  Calendar: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  ),
  Briefcase: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
      <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
    </svg>
  ),
  Users: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  CreditCard: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <line x1="2" y1="10" x2="22" y2="10" />
    </svg>
  ),
  Shield: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  ),
  BarChart: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="18" y1="20" x2="18" y2="10" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
    </svg>
  ),
  ChevronRight: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="9 18 15 12 9 6" />
    </svg>
  ),
};

const AdminSidebar = ({ activeTab, setActiveTab, currentUser }) => {
  const menuItems = [
    { id: 'overview', label: 'Tổng quan', Icon: Icons.BarChart },
    { id: 'classes', label: 'Lớp học', Icon: Icons.Book },
    { id: 'schedules', label: 'Lịch học', Icon: Icons.Calendar },
    { id: 'teachers', label: 'Giáo viên', Icon: Icons.Briefcase },
    { id: 'students', label: 'Học sinh', Icon: Icons.Users },
    { id: 'invoices', label: 'Hóa đơn & Học phí', Icon: Icons.CreditCard },
    ...(isSuperAdmin(currentUser?.role)
      ? [{ id: 'admins', label: 'Quản trị viên', Icon: Icons.Shield }]
      : []),
  ];

  return (
    <div className="gl-sb-root">
      <div className="gl-sb-card">
        <div className="gl-sb-header">
          <div className="gl-sb-header-icon">
            <Icons.Grid />
          </div>
          <div className="gl-sb-header-title">Danh mục quản trị</div>
        </div>

        <nav className="gl-sb-nav" aria-label="Danh mục quản trị">
          {menuItems.map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                className={`gl-sb-item ${isActive ? 'is-active' : ''}`}
              >
                <span className="gl-sb-item-icon">
                  <Icon />
                </span>
                <span className="gl-sb-item-label">{label}</span>
                {isActive && (
                  <span className="gl-sb-item-arrow">
                    <Icons.ChevronRight />
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="gl-sb-footer d-flex align-items-center justify-content-between gap-2">
          <span style={{ fontSize: '12px', color: 'var(--gl-muted)', fontWeight: 500 }}>
            Cấp quyền
          </span>
          <span className="gl-sb-status-pill is-completed">
            <span className="gl-sb-status-dot" />
            {currentUser?.role || 'ADMIN'}
          </span>
        </div>
      </div>
    </div>
  );
};

export default AdminSidebar;
