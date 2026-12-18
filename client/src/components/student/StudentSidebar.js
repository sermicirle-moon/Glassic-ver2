import React from 'react';

const Icons = {
  Grid: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
    </svg>
  ),
  Home: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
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
  Book: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  ),
  ClipboardCheck: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <path d="m9 14 2 2 4-4" />
    </svg>
  ),
  Award: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="8" r="6" />
      <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
    </svg>
  ),
  Bell: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  ),
  CreditCard: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <line x1="2" y1="10" x2="22" y2="10" />
    </svg>
  ),
  User: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  ),
  ChevronRight: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="9 18 15 12 9 6" />
    </svg>
  ),
};

const MENU_ITEMS = [
  { id: 'overview', label: 'Tổng quan', Icon: Icons.Home },
  { id: 'schedule', label: 'Thời khóa biểu', Icon: Icons.Calendar },
  { id: 'my-class', label: 'Lớp học của tôi', Icon: Icons.Book },
  { id: 'attendance', label: 'Điểm danh', Icon: Icons.ClipboardCheck },
  { id: 'grades', label: 'Kết quả học tập', Icon: Icons.Award },
  { id: 'posts', label: 'Thông báo & Tài liệu', Icon: Icons.Bell },
  { id: 'billing', label: 'Học phí & Thanh toán', Icon: Icons.CreditCard },
  { id: 'profile', label: 'Hồ sơ cá nhân', Icon: Icons.User },
];

const StudentSidebar = ({ activeTab, setActiveTab, activeClass, activeClasses = [], onSelectClass }) => {
  const isCompleted = activeClass?.status === 'COMPLETED';

  return (
    <div className="gl-sb-root">
      <div className="gl-sb-card">
        <div className="gl-sb-header">
          <div className="gl-sb-header-icon">
            <Icons.Grid />
          </div>
          <div className="gl-sb-header-title">Danh mục học viên</div>
        </div>

        <nav className="gl-sb-nav" aria-label="Danh mục học viên">
          {MENU_ITEMS.map(({ id, label, Icon }) => {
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

        <div className="gl-sb-footer">
          <div className="text-secondary mb-1" style={{ fontSize: '11.5px', fontWeight: 600 }}>
            Lớp đang chọn
          </div>
          {activeClasses.length > 1 ? (
            <div className="mb-2">
              <select
                className="form-select form-select-sm mb-1"
                style={{ fontSize: '12px' }}
                value={activeClass?.classId || ''}
                onChange={(e) => onSelectClass && onSelectClass(e.target.value)}
              >
                {activeClasses.map((c) => (
                  <option key={c.classId} value={c.classId}>
                    {c.className} ({c.grade}){c.status === 'COMPLETED' ? ' — Đã hoàn thành' : ''}
                  </option>
                ))}
              </select>
              <div className="text-muted" style={{ fontSize: '11px' }}>
                Tổng cộng {activeClasses.length} lớp học
              </div>
            </div>
          ) : (
            <div className="fw-semibold text-dark mb-2" style={{ fontSize: '13px' }}>
              {activeClass ? `${activeClass.className} (${activeClass.grade})` : 'Chưa xếp lớp'}
            </div>
          )}

          <div className="d-flex align-items-center justify-content-between">
            <span style={{ fontSize: '11.5px', color: 'var(--gl-muted)', fontWeight: 500 }}>
              Trạng thái
            </span>
            <span className={`gl-sb-status-pill ${isCompleted ? 'is-completed' : ''}`}>
              <span className="gl-sb-status-dot" />
              {isCompleted ? 'Đã hoàn thành' : 'Đang theo học'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StudentSidebar;
