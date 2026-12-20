import React from 'react';

const SCOPED_STYLES = `
  .gl-sb-root {
    --gl-primary: #3577A8;
    --gl-primary-dark: #1E5682;
    --gl-accent: #6AAAD6;
    --gl-pastel-bg: #EAF4FC;
    --gl-pastel-soft: #F4F9FE;
    --gl-pastel-tint: #F8FBFF;
    --gl-border: #D7E6F4;
    --gl-border-strong: #C2DDF2;
    --gl-text: #1F354D;
    --gl-muted: #5F7991;
    color: var(--gl-text);
  }

  .gl-sb-card {
    background: #FFFFFF;
    border: 1px solid var(--gl-border);
    border-radius: 16px;
    box-shadow: 0 8px 26px rgba(53, 119, 168, 0.07);
    overflow: hidden;
  }

  .gl-sb-header {
    padding: 16px 18px;
    background: linear-gradient(135deg, #F5FAFF 0%, #FFFFFF 65%, #EFF7FD 100%);
    border-bottom: 1px solid var(--gl-border);
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .gl-sb-header-icon {
    width: 32px;
    height: 32px;
    border-radius: 10px;
    background: var(--gl-pastel-bg);
    color: var(--gl-primary);
    border: 1px solid #CAE2F5;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .gl-sb-header-title {
    font-size: 11.5px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #3B5B78;
    line-height: 1.25;
  }

  .gl-sb-nav {
    padding: 10px;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }

  @media (min-width: 768px) and (max-width: 991.98px) {
    .gl-sb-nav {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }

  @media (min-width: 992px) {
    .gl-sb-nav {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
  }

  .gl-sb-item {
    position: relative;
    width: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 9px 11px;
    border-radius: 11px;
    border: 1px solid transparent;
    background: transparent;
    color: #3E5A75;
    font-size: 13.5px;
    font-weight: 500;
    text-align: left;
    cursor: pointer;
    transition:
      background-color 0.15s ease,
      border-color 0.15s ease,
      color 0.15s ease,
      box-shadow 0.15s ease;
  }

  .gl-sb-item:hover:not(.is-active) {
    background: var(--gl-pastel-soft);
    color: var(--gl-text);
  }

  .gl-sb-item:focus-visible {
    outline: none;
    box-shadow: 0 0 0 3px rgba(106, 170, 214, 0.35);
  }

  .gl-sb-item.is-active {
    background: linear-gradient(135deg, #EAF4FC 0%, #DFEEFA 100%);
    border-color: var(--gl-border-strong);
    color: var(--gl-primary-dark);
    font-weight: 700;
    box-shadow: 0 2px 8px rgba(53, 119, 168, 0.08);
  }

  .gl-sb-item.is-active::before {
    content: '';
    position: absolute;
    left: 0;
    top: 8px;
    bottom: 8px;
    width: 3px;
    border-radius: 0 4px 4px 0;
    background: var(--gl-primary);
  }

  .gl-sb-item-icon {
    width: 30px;
    height: 30px;
    border-radius: 8px;
    background: #F3F8FD;
    color: #5C7B97;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    transition:
      background-color 0.15s ease,
      color 0.15s ease,
      border-color 0.15s ease;
    border: 1px solid transparent;
  }

  .gl-sb-item:hover:not(.is-active) .gl-sb-item-icon {
    background: #FFFFFF;
    color: var(--gl-primary);
    border-color: #DCEAF6;
  }

  .gl-sb-item.is-active .gl-sb-item-icon {
    background: #FFFFFF;
    color: var(--gl-primary);
    border-color: #C5DFF4;
    box-shadow: 0 1px 4px rgba(53, 119, 168, 0.1);
  }

  .gl-sb-item-label {
    flex: 1;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .gl-sb-item-arrow {
    color: var(--gl-primary);
    display: inline-flex;
    align-items: center;
    flex-shrink: 0;
    opacity: 0.85;
  }

  @media (max-width: 991.98px) {
    .gl-sb-item-arrow {
      display: none;
    }
  }

  .gl-sb-footer {
    padding: 13px 16px;
    background: var(--gl-pastel-tint);
    border-top: 1px solid #E8F1F9;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .gl-sb-footer-label {
    font-size: 12px;
    color: var(--gl-muted);
    font-weight: 500;
  }

  .gl-sb-status-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 3px 9px;
    border-radius: 999px;
    background: #EAF8F1;
    border: 1px solid #BCE5D0;
    color: #1B6E4A;
    font-size: 11.5px;
    font-weight: 600;
    white-space: nowrap;
  }

  .gl-sb-status-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #22A06B;
    box-shadow: 0 0 0 3px rgba(34, 160, 107, 0.18);
    animation: gl-sb-pulse 2.2s ease-in-out infinite;
  }

  @keyframes gl-sb-pulse {
    0%, 100% {
      box-shadow: 0 0 0 2px rgba(34, 160, 107, 0.18);
    }
    50% {
      box-shadow: 0 0 0 4px rgba(34, 160, 107, 0.08);
    }
  }
`;

const Icons = {
  Grid: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
    </svg>
  ),
  User: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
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
  FileText: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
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

const MENU_ITEMS = [
  { id: 'profile', label: 'Hồ sơ cá nhân', Icon: Icons.User },
  { id: 'classes', label: 'Danh sách lớp', Icon: Icons.Book },
  { id: 'attendance', label: 'Điểm danh', Icon: Icons.ClipboardCheck },
  { id: 'grades', label: 'Kết quả học tập', Icon: Icons.Award },
  { id: 'posts', label: 'Quản lý bài đăng', Icon: Icons.FileText },
  { id: 'analytics', label: 'Báo cáo & Thống kê', Icon: Icons.BarChart },
];

const TeacherSidebar = ({ activeTab, setActiveTab }) => {
  return (
    <div className="gl-sb-root">
      <style>{SCOPED_STYLES}</style>

      <div className="gl-sb-card">
        <div className="gl-sb-header">
          <div className="gl-sb-header-icon">
            <Icons.Grid />
          </div>
          <div className="gl-sb-header-title">Danh mục giảng viên</div>
        </div>

        <nav className="gl-sb-nav" aria-label="Danh mục giảng viên">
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
          <span className="gl-sb-footer-label">Trạng thái</span>
          <span className="gl-sb-status-pill">
            <span className="gl-sb-status-dot" />
            Đang hoạt động
          </span>
        </div>
      </div>
    </div>
  );
};

export default TeacherSidebar;