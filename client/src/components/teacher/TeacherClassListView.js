import React, { useState, useEffect } from 'react';
import axios from 'axios';

const CLASS_STATUS_LABEL = {
  ACTIVE: 'Đang hoạt động',
  COMPLETED: 'Đã hoàn thành',
  ARCHIVED: 'Đã lưu trữ',
};

const ENROLLMENT_STATUS_LABEL = {
  ACTIVE: 'Đang học',
  TRANSFERRED: 'Chuyển lớp',
  COMPLETED: 'Hoàn thành',
  DROPPED: 'Nghỉ học',
};

const STATUS_STYLE = {
  ACTIVE: {
    bg: '#EAF8F1',
    color: '#1B6E4A',
    border: '#BCE5D0',
    dot: '#22A06B',
  },
  COMPLETED: {
    bg: '#EAF4FC',
    color: '#256291',
    border: '#C2DFF4',
    dot: '#4A90C2',
  },
  TRANSFERRED: {
    bg: '#FEF6E8',
    color: '#9A5B13',
    border: '#F5DDB4',
    dot: '#D9822B',
  },
  DROPPED: {
    bg: '#FDEEEF',
    color: '#9E2A2B',
    border: '#F5C7C9',
    dot: '#D14343',
  },
  ARCHIVED: {
    bg: '#F1F5F9',
    color: '#516578',
    border: '#D7E2EC',
    dot: '#8296A8',
  },
};

const XLSX_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const SCOPED_STYLES = `
  .gl-clv-root {
    --gl-primary: #3577A8;
    --gl-primary-hover: #2B6490;
    --gl-accent: #6AAAD6;
    --gl-pastel-bg: #EAF4FC;
    --gl-pastel-soft: #F4F9FE;
    --gl-pastel-tint: #F8FBFF;
    --gl-border: #D7E6F4;
    --gl-border-strong: #BDD6EC;
    --gl-text: #1F354D;
    --gl-muted: #5F7991;
    color: var(--gl-text);
    font-size: 14px;
  }

  .gl-clv-card {
    background: #FFFFFF;
    border: 1px solid var(--gl-border);
    border-radius: 16px;
    box-shadow: 0 8px 26px rgba(53, 119, 168, 0.07);
    overflow: hidden;
  }

  .gl-clv-header {
    padding: 20px 24px;
    background: linear-gradient(135deg, #F5FAFF 0%, #FFFFFF 65%, #EFF7FD 100%);
    border-bottom: 1px solid var(--gl-border);
  }

  .gl-clv-title-icon {
    width: 40px;
    height: 40px;
    border-radius: 12px;
    background: var(--gl-pastel-bg);
    color: var(--gl-primary);
    border: 1px solid #CAE2F5;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .gl-clv-title {
    font-size: 18px;
    font-weight: 700;
    color: var(--gl-text);
    letter-spacing: -0.01em;
    margin: 0;
  }

  .gl-clv-subtitle {
    font-size: 13px;
    color: var(--gl-muted);
    margin-top: 2px;
  }

  .gl-clv-stats {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
    padding: 16px 24px;
    background: #FFFFFF;
    border-bottom: 1px solid #E8F1F9;
  }

  @media (max-width: 767.98px) {
    .gl-clv-stats {
      grid-template-columns: 1fr;
    }
    .gl-clv-header,
    .gl-clv-toolbar {
      padding: 16px;
    }
  }

  .gl-clv-stat-box {
    background: var(--gl-pastel-tint);
    border: 1px solid #E0EDF8;
    border-radius: 12px;
    padding: 12px 14px;
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .gl-clv-stat-icon {
    width: 34px;
    height: 34px;
    border-radius: 10px;
    background: #FFFFFF;
    border: 1px solid var(--gl-border);
    color: var(--gl-primary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .gl-clv-stat-label {
    font-size: 12px;
    color: var(--gl-muted);
    line-height: 1.25;
  }

  .gl-clv-stat-value {
    font-size: 18px;
    font-weight: 700;
    color: var(--gl-text);
    line-height: 1.25;
    font-variant-numeric: tabular-nums;
  }

  .gl-clv-toolbar {
    padding: 14px 24px;
    background: var(--gl-pastel-soft);
    border-bottom: 1px solid var(--gl-border);
  }

  .gl-clv-search-wrap {
    position: relative;
    width: 100%;
    max-width: 300px;
  }

  .gl-clv-search-icon {
    position: absolute;
    left: 11px;
    top: 50%;
    transform: translateY(-50%);
    color: #7D9AB4;
    pointer-events: none;
    display: inline-flex;
  }

  .gl-clv-search {
    width: 100%;
    height: 36px;
    padding: 6px 30px 6px 34px;
    font-size: 13.5px;
    color: var(--gl-text);
    background: #FFFFFF;
    border: 1px solid var(--gl-border-strong);
    border-radius: 10px;
    outline: none;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }

  .gl-clv-search::placeholder {
    color: #8BA4BA;
  }

  .gl-clv-search:focus {
    border-color: var(--gl-accent);
    box-shadow: 0 0 0 3px rgba(106, 170, 214, 0.22);
  }

  .gl-clv-clear-btn {
    position: absolute;
    right: 8px;
    top: 50%;
    transform: translateY(-50%);
    border: none;
    background: transparent;
    color: #7D9AB4;
    padding: 2px;
    border-radius: 6px;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }

  .gl-clv-clear-btn:hover {
    background: var(--gl-pastel-bg);
    color: var(--gl-text);
  }

  .gl-clv-btn-primary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    height: 36px;
    padding: 0 15px;
    border-radius: 10px;
    border: 1px solid var(--gl-primary);
    background: var(--gl-primary);
    color: #FFFFFF;
    font-size: 13.5px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 0.15s ease, border-color 0.15s ease, transform 0.1s ease;
  }

  .gl-clv-btn-primary:hover:not(:disabled) {
    background: var(--gl-primary-hover);
    border-color: var(--gl-primary-hover);
  }

  .gl-clv-btn-primary:active:not(:disabled) {
    transform: translateY(1px);
  }

  .gl-clv-btn-primary:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .gl-clv-btn-soft {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 32px;
    padding: 0 12px;
    border-radius: 9px;
    border: 1px solid #C2DDF2;
    background: var(--gl-pastel-bg);
    color: #24608F;
    font-size: 13px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  }

  .gl-clv-btn-soft:hover:not(:disabled) {
    background: #D8ECFA;
    border-color: #9CC7E7;
    color: #1B4E78;
  }

  .gl-clv-btn-soft:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .gl-clv-btn-back {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 10px;
    margin-bottom: 10px;
    margin-left: -4px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: var(--gl-primary);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition: background-color 0.15s ease;
  }

  .gl-clv-btn-back:hover {
    background: var(--gl-pastel-bg);
  }

  .gl-clv-code-pill {
    display: inline-flex;
    align-items: center;
    padding: 3px 9px;
    border-radius: 7px;
    background: #EDF5FC;
    color: #26608E;
    border: 1px solid #CEE2F3;
    font-size: 12px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.01em;
  }

  .gl-clv-meta-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 4px 10px;
    border-radius: 8px;
    background: #FFFFFF;
    border: 1px solid var(--gl-border);
    color: var(--gl-muted);
    font-size: 12.5px;
    font-variant-numeric: tabular-nums;
  }

  .gl-clv-meta-chip strong {
    color: var(--gl-text);
    font-weight: 600;
  }

  .gl-clv-table {
    width: 100%;
    margin: 0;
    border-collapse: separate;
    border-spacing: 0;
    font-size: 13.5px;
  }

  .gl-clv-table thead th {
    background: #F3F8FD;
    color: #4D6A85;
    font-size: 11.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    padding: 12px 14px;
    border-bottom: 1px solid var(--gl-border);
    white-space: nowrap;
  }

  .gl-clv-table tbody td {
    padding: 13px 14px;
    border-bottom: 1px solid #EDF3F9;
    vertical-align: middle;
    color: var(--gl-text);
  }

  .gl-clv-table tbody tr:last-child td {
    border-bottom: none;
  }

  .gl-clv-table tbody tr {
    transition: background-color 0.12s ease;
  }

  .gl-clv-table tbody tr:hover {
    background: var(--gl-pastel-soft);
  }

  .gl-clv-num {
    font-variant-numeric: tabular-nums;
  }

  .gl-clv-progress {
    width: 84px;
    height: 5px;
    border-radius: 99px;
    background: #E4EFF8;
    overflow: hidden;
    margin-top: 5px;
  }

  .gl-clv-progress-bar {
    height: 100%;
    border-radius: 99px;
    background: linear-gradient(90deg, #7AB8E1 0%, #4A90C2 100%);
    transition: width 0.25s ease;
  }

  .gl-clv-avatar {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: var(--gl-pastel-bg);
    color: #26608E;
    border: 1px solid #C5DFF4;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 12.5px;
    font-weight: 700;
    flex-shrink: 0;
  }

  .gl-clv-status {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 600;
    border: 1px solid transparent;
    white-space: nowrap;
  }

  .gl-clv-status-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .gl-clv-alert {
    margin: 14px 24px 0;
    padding: 10px 14px;
    border-radius: 10px;
    background: #FDEEEF;
    border: 1px solid #F5C7C9;
    color: #9E2A2B;
    font-size: 13px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .gl-clv-empty {
    padding: 44px 20px;
    text-align: center;
    color: var(--gl-muted);
  }

  .gl-clv-empty-icon {
    width: 48px;
    height: 48px;
    border-radius: 14px;
    background: var(--gl-pastel-bg);
    color: var(--gl-accent);
    border: 1px solid var(--gl-border);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 12px;
  }

  .gl-clv-spinner {
    width: 14px;
    height: 14px;
    border: 2px solid currentColor;
    border-right-color: transparent;
    border-radius: 50%;
    display: inline-block;
    animation: gl-clv-spin 0.65s linear infinite;
  }

  @keyframes gl-clv-spin {
    to { transform: rotate(360deg); }
  }

  .gl-clv-skeleton {
    height: 14px;
    border-radius: 6px;
    background: linear-gradient(90deg, #EDF4FB 25%, #E0EDF8 50%, #EDF4FB 75%);
    background-size: 200% 100%;
    animation: gl-clv-shimmer 1.3s ease-in-out infinite;
  }

  @keyframes gl-clv-shimmer {
    0% { background-position: 200% 0; }
    100% { background-position: -200% 0; }
  }
`;

const Icons = {
  Book: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  ),
  Users: ({ size = 17 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  CheckCircle: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  ),
  Layers: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="12 2 2 7 12 12 22 7 12 2" />
      <polyline points="2 17 12 22 22 17" />
      <polyline points="2 12 12 17 22 12" />
    </svg>
  ),
  Search: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  ),
  Close: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  ),
  Download: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  ),
  ArrowLeft: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="12 19 5 12 12 5" />
    </svg>
  ),
  Calendar: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  ),
  ChevronRight: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="9 18 15 12 9 6" />
    </svg>
  ),
  Alert: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  ),
};

const downloadExcel = async (url, fallbackFileName) => {
  try {
    const response = await axios.get(url, { responseType: 'blob' });
    const disposition = response.headers?.['content-disposition'] || '';
    const match = disposition.match(/filename="?([^";]+)"?/i);
    const fileName = match?.[1] || fallbackFileName;

    const blob = new Blob([response.data], { type: XLSX_MIME });
    const downloadUrl = window.URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => window.URL.revokeObjectURL(downloadUrl), 1000);
  } catch (err) {
    let message = 'Xuất file Excel thất bại. Vui lòng thử lại.';
    const errorData = err.response?.data;

    if (errorData instanceof Blob) {
      try {
        const parsed = JSON.parse(await errorData.text());
        message = parsed?.errors?.[0]?.message || message;
      } catch {
        if (err.response?.status) {
          message = `Xuất file Excel thất bại (HTTP ${err.response.status}).`;
        }
      }
    } else if (err.message) {
      message = err.message;
    }

    throw new Error(message);
  }
};

const getStatusStyle = (status) => STATUS_STYLE[status] || STATUS_STYLE.ARCHIVED;

const getNameInitial = (fullName) => {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return parts[parts.length - 1].charAt(0).toUpperCase();
};

const formatDate = (rawDate) => {
  if (!rawDate) return '—';
  const isoPart = String(rawDate).slice(0, 10);
  const parts = isoPart.split('-');
  if (parts.length !== 3) return rawDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

const StatusBadge = ({ status, label }) => {
  const st = getStatusStyle(status);
  return (
    <span
      className="gl-clv-status"
      style={{
        backgroundColor: st.bg,
        color: st.color,
        borderColor: st.border,
      }}
    >
      <span className="gl-clv-status-dot" style={{ backgroundColor: st.dot }} />
      {label}
    </span>
  );
};

const TeacherClassListView = () => {
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // State khi xem chi tiết học sinh của 1 lớp
  const [selectedClass, setSelectedClass] = useState(null);
  const [loadingClassId, setLoadingClassId] = useState(null);
  const [studentSearch, setStudentSearch] = useState('');

  // State xuất Excel
  const [exportingClasses, setExportingClasses] = useState(false);
  const [exportingStudents, setExportingStudents] = useState(false);

  useEffect(() => {
    const fetchMyClasses = async () => {
      try {
        const { data } = await axios.get('/api/users/teachers/me/classes');
        setClasses(data);
      } catch (err) {
        setError('Không thể tải danh sách lớp phụ trách.');
      } finally {
        setLoading(false);
      }
    };

    fetchMyClasses();
  }, []);

  const handleViewClassStudents = async (classId) => {
    setLoadingClassId(classId);
    setStudentSearch('');
    setError('');

    try {
      const { data } = await axios.get(
        `/api/users/teachers/me/classes/${encodeURIComponent(classId)}/students`
      );
      setSelectedClass(data);
    } catch (err) {
      setError('Không thể tải danh sách học sinh của lớp này.');
    } finally {
      setLoadingClassId(null);
    }
  };

  const handleBackToList = () => {
    setSelectedClass(null);
    setStudentSearch('');
    setError('');
  };

  const handleExportClasses = async () => {
    setExportingClasses(true);
    setError('');

    try {
      await downloadExcel(
        '/api/users/teachers/me/classes/export',
        'danh-sach-lop-hoc.xlsx'
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setExportingClasses(false);
    }
  };

  const handleExportStudents = async (classId) => {
    setExportingStudents(true);
    setError('');

    try {
      await downloadExcel(
        `/api/users/teachers/me/classes/${encodeURIComponent(classId)}/students/export`,
        `danh-sach-hoc-sinh-${classId}.xlsx`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setExportingStudents(false);
    }
  };

  const renderErrorAlert = () => {
    if (!error) return null;
    return (
      <div className="gl-clv-alert" role="alert">
        <div className="d-flex align-items-center gap-2">
          <Icons.Alert />
          <span>{error}</span>
        </div>
        <button
          type="button"
          className="gl-clv-clear-btn position-static"
          style={{ transform: 'none', color: '#9E2A2B' }}
          aria-label="Đóng thông báo lỗi"
          onClick={() => setError('')}
        >
          <Icons.Close />
        </button>
      </div>
    );
  };

  let content;

  if (loading) {
    content = (
      <div className="gl-clv-card">
        <div className="gl-clv-header">
          <div className="d-flex align-items-center gap-3">
            <div className="gl-clv-title-icon">
              <Icons.Book />
            </div>
            <div>
              <div className="gl-clv-skeleton mb-2" style={{ width: '210px', height: '18px' }} />
              <div className="gl-clv-skeleton" style={{ width: '150px', height: '12px' }} />
            </div>
          </div>
        </div>
        <div className="p-4 d-flex flex-column gap-3">
          {[1, 2, 3].map((row) => (
            <div key={row} className="gl-clv-skeleton" style={{ width: '100%', height: '38px', borderRadius: '10px' }} />
          ))}
        </div>
      </div>
    );
  } else if (selectedClass) {
    // CHẾ ĐỘ 2: CHI TIẾT DANH SÁCH HỌC SINH CỦA LỚP
    const enrollments = selectedClass.enrollments || [];
    const activeCount = enrollments.filter((item) => item.status === 'ACTIVE').length;
    const completedCount = enrollments.filter((item) => item.status === 'COMPLETED').length;
    const displayCount =
      selectedClass.status === 'COMPLETED' ? completedCount : activeCount;

    const filteredEnrollments = enrollments.filter((item) => {
      const st = item.student || {};
      const keyword = studentSearch.toLowerCase().trim();
      if (!keyword) return true;
      return (
        String(st.studentId || '').toLowerCase().includes(keyword) ||
        String(st.studentName || '').toLowerCase().includes(keyword) ||
        String(st.phoneNumber || '').toLowerCase().includes(keyword)
      );
    });

    const capacityPercent =
      selectedClass.maxStudents > 0
        ? Math.min(100, Math.round((displayCount / selectedClass.maxStudents) * 100))
        : 0;

    content = (
      <div className="gl-clv-card">
        <div className="gl-clv-header">
          <button
            type="button"
            onClick={handleBackToList}
            className="gl-clv-btn-back"
          >
            <Icons.ArrowLeft />
            Quay lại danh sách lớp
          </button>

          <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
            <div>
              <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                <h5 className="gl-clv-title">Lớp {selectedClass.className}</h5>
                <span className="gl-clv-code-pill">{selectedClass.classId}</span>
                {selectedClass.status && (
                  <StatusBadge
                    status={selectedClass.status}
                    label={CLASS_STATUS_LABEL[selectedClass.status] || selectedClass.status}
                  />
                )}
              </div>

              <div className="d-flex flex-wrap align-items-center gap-2">
                <span className="gl-clv-meta-chip">
                  Khối: <strong>{selectedClass.grade || '—'}</strong>
                </span>
                <span className="gl-clv-meta-chip">
                  Sĩ số:{' '}
                  <strong>
                    {selectedClass.maxStudents > 0
                      ? `${displayCount}/${selectedClass.maxStudents}`
                      : displayCount}{' '}
                    học sinh
                  </strong>
                </span>
                <span className="gl-clv-meta-chip">
                  <Icons.Calendar />
                  {formatDate(selectedClass.startDate)} – {formatDate(selectedClass.endDate)}
                </span>
              </div>

              {selectedClass.maxStudents > 0 && (
                <div className="gl-clv-progress mt-2" style={{ width: '180px' }}>
                  <div
                    className="gl-clv-progress-bar"
                    style={{ width: `${capacityPercent}%` }}
                  />
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={exportingStudents || enrollments.length === 0}
              onClick={() => handleExportStudents(selectedClass.classId)}
              className="gl-clv-btn-primary align-self-start align-self-md-center"
            >
              {exportingStudents ? <span className="gl-clv-spinner" /> : <Icons.Download />}
              {exportingStudents ? 'Đang xuất...' : 'Xuất Excel học sinh'}
            </button>
          </div>
        </div>

        {renderErrorAlert()}

        <div className="gl-clv-toolbar d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2">
          <div className="d-flex align-items-center gap-2 fw-semibold" style={{ fontSize: '13.5px' }}>
            <span style={{ color: '#3577A8', display: 'inline-flex' }}>
              <Icons.Users size={16} />
            </span>
            <span>Danh sách học sinh</span>
            <span className="gl-clv-code-pill">
              {filteredEnrollments.length}
              {studentSearch.trim() ? `/${enrollments.length}` : ''}
            </span>
          </div>

          <div className="gl-clv-search-wrap">
            <span className="gl-clv-search-icon">
              <Icons.Search />
            </span>
            <input
              type="text"
              className="gl-clv-search"
              placeholder="Tìm mã, họ tên hoặc SĐT..."
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
            />
            {studentSearch && (
              <button
                type="button"
                className="gl-clv-clear-btn"
                aria-label="Xóa từ khóa tìm kiếm"
                onClick={() => setStudentSearch('')}
              >
                <Icons.Close />
              </button>
            )}
          </div>
        </div>

        <div className="table-responsive">
          <table className="gl-clv-table">
            <thead>
              <tr>
                <th className="ps-4" style={{ width: '58px' }}>STT</th>
                <th>Mã học sinh</th>
                <th>Họ và tên</th>
                <th>Giới tính</th>
                <th>Ngày sinh</th>
                <th>Số điện thoại</th>
                <th>Ngày vào lớp</th>
                <th className="pe-4">Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {filteredEnrollments.length === 0 ? (
                <tr>
                  <td colSpan="8">
                    <div className="gl-clv-empty">
                      <div className="gl-clv-empty-icon">
                        <Icons.Users size={22} />
                      </div>
                      <div className="fw-semibold mb-1" style={{ color: '#1F354D' }}>
                        {studentSearch.trim()
                          ? 'Không tìm thấy học sinh phù hợp'
                          : 'Lớp này chưa có học sinh'}
                      </div>
                      <div style={{ fontSize: '13px' }}>
                        {studentSearch.trim()
                          ? `Không có kết quả nào khớp với "${studentSearch}".`
                          : 'Học sinh sẽ hiển thị tại đây khi được thêm vào lớp.'}
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredEnrollments.map((item, index) => {
                  const student = item.student || {};
                  return (
                    <tr key={item.id ?? `${student.studentId}-${index}`}>
                      <td className="ps-4 gl-clv-num" style={{ color: '#7D9AB4' }}>
                        {index + 1}
                      </td>
                      <td>
                        <span className="gl-clv-code-pill">{student.studentId}</span>
                      </td>
                      <td>
                        <div className="d-flex align-items-center gap-2">
                          <span className="gl-clv-avatar">
                            {getNameInitial(student.studentName)}
                          </span>
                          <span className="fw-semibold">{student.studentName}</span>
                        </div>
                      </td>
                      <td style={{ color: '#4E6B86' }}>{student.gender || '—'}</td>
                      <td className="gl-clv-num" style={{ color: '#4E6B86' }}>
                        {formatDate(student.dateOfBirth)}
                      </td>
                      <td className="gl-clv-num" style={{ color: '#4E6B86' }}>
                        {student.phoneNumber || '—'}
                      </td>
                      <td className="gl-clv-num" style={{ color: '#4E6B86' }}>
                        {formatDate(item.joinDate)}
                      </td>
                      <td className="pe-4">
                        <StatusBadge
                          status={item.status}
                          label={ENROLLMENT_STATUS_LABEL[item.status] || item.status}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  } else {
    // CHẾ ĐỘ 1: DANH SÁCH LỚP PHỤ TRÁCH
    const filteredClasses = classes.filter((cls) => {
      const keyword = searchTerm.toLowerCase().trim();
      if (!keyword) return true;
      return (
        String(cls.classId || '').toLowerCase().includes(keyword) ||
        String(cls.className || '').toLowerCase().includes(keyword) ||
        String(cls.grade || '').toLowerCase().includes(keyword)
      );
    });

    const activeClassCount = classes.filter((cls) => cls.status === 'ACTIVE').length;
    const totalStudents = classes.reduce(
      (sum, cls) => sum + (cls._count?.enrollments ?? 0),
      0
    );

    content = (
      <div className="gl-clv-card">
        <div className="gl-clv-header d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
          <div className="d-flex align-items-center gap-3">
            <div className="gl-clv-title-icon">
              <Icons.Book />
            </div>
            <div>
              <h5 className="gl-clv-title">Danh sách lớp phụ trách</h5>
              <div className="gl-clv-subtitle">
                Quản lý thông tin các lớp được phân công và danh sách học sinh
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={exportingClasses || classes.length === 0}
            onClick={handleExportClasses}
            className="gl-clv-btn-primary align-self-start align-self-md-center"
          >
            {exportingClasses ? <span className="gl-clv-spinner" /> : <Icons.Download />}
            {exportingClasses ? 'Đang xuất...' : 'Xuất Excel'}
          </button>
        </div>

        <div className="gl-clv-stats">
          <div className="gl-clv-stat-box">
            <div className="gl-clv-stat-icon">
              <Icons.Layers />
            </div>
            <div>
              <div className="gl-clv-stat-label">Tổng số lớp</div>
              <div className="gl-clv-stat-value">{classes.length}</div>
            </div>
          </div>
          <div className="gl-clv-stat-box">
            <div className="gl-clv-stat-icon" style={{ color: '#22A06B' }}>
              <Icons.CheckCircle />
            </div>
            <div>
              <div className="gl-clv-stat-label">Đang hoạt động</div>
              <div className="gl-clv-stat-value">{activeClassCount}</div>
            </div>
          </div>
          <div className="gl-clv-stat-box">
            <div className="gl-clv-stat-icon">
              <Icons.Users size={17} />
            </div>
            <div>
              <div className="gl-clv-stat-label">Tổng học sinh đang học</div>
              <div className="gl-clv-stat-value">{totalStudents}</div>
            </div>
          </div>
        </div>

        {renderErrorAlert()}

        <div className="gl-clv-toolbar d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2">
          <div className="fw-semibold" style={{ fontSize: '13.5px', color: '#42607A' }}>
            Hiển thị {filteredClasses.length}/{classes.length} lớp học
          </div>

          <div className="gl-clv-search-wrap">
            <span className="gl-clv-search-icon">
              <Icons.Search />
            </span>
            <input
              type="text"
              className="gl-clv-search"
              placeholder="Tìm mã lớp, tên lớp, khối..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button
                type="button"
                className="gl-clv-clear-btn"
                aria-label="Xóa từ khóa tìm kiếm"
                onClick={() => setSearchTerm('')}
              >
                <Icons.Close />
              </button>
            )}
          </div>
        </div>

        <div className="table-responsive">
          <table className="gl-clv-table">
            <thead>
              <tr>
                <th className="ps-4" style={{ width: '58px' }}>STT</th>
                <th>Mã lớp</th>
                <th>Tên lớp</th>
                <th>Khối</th>
                <th>Sĩ số</th>
                <th>Thời gian</th>
                <th>Trạng thái</th>
                <th className="text-end pe-4">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredClasses.length === 0 ? (
                <tr>
                  <td colSpan="8">
                    <div className="gl-clv-empty">
                      <div className="gl-clv-empty-icon">
                        <Icons.Book />
                      </div>
                      <div className="fw-semibold mb-1" style={{ color: '#1F354D' }}>
                        {searchTerm.trim()
                          ? 'Không tìm thấy lớp học phù hợp'
                          : 'Chưa có lớp học nào được phân công'}
                      </div>
                      <div style={{ fontSize: '13px' }}>
                        {searchTerm.trim()
                          ? `Không có kết quả nào khớp với "${searchTerm}".`
                          : 'Danh sách lớp phụ trách sẽ xuất hiện tại đây.'}
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredClasses.map((cls, index) => {
                  const activeCount = cls._count?.enrollments ?? 0;
                  const maxStudents = cls.maxStudents || 0;
                  const percent =
                    maxStudents > 0
                      ? Math.min(100, Math.round((activeCount / maxStudents) * 100))
                      : 0;
                  const isRowLoading = loadingClassId === cls.classId;

                  return (
                    <tr key={cls.classId}>
                      <td className="ps-4 gl-clv-num" style={{ color: '#7D9AB4' }}>
                        {index + 1}
                      </td>
                      <td>
                        <span className="gl-clv-code-pill">{cls.classId}</span>
                      </td>
                      <td className="fw-semibold">{cls.className}</td>
                      <td style={{ color: '#4E6B86' }}>{cls.grade || '—'}</td>
                      <td>
                        <div className="gl-clv-num fw-medium" style={{ fontSize: '13px' }}>
                          {maxStudents > 0
                            ? `${activeCount}/${maxStudents} học sinh`
                            : `${activeCount} học sinh`}
                        </div>
                        {maxStudents > 0 && (
                          <div className="gl-clv-progress">
                            <div
                              className="gl-clv-progress-bar"
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                        )}
                      </td>
                      <td className="gl-clv-num" style={{ color: '#4E6B86', whiteSpace: 'nowrap' }}>
                        {formatDate(cls.startDate)} – {formatDate(cls.endDate)}
                      </td>
                      <td>
                        <StatusBadge
                          status={cls.status}
                          label={CLASS_STATUS_LABEL[cls.status] || cls.status}
                        />
                      </td>
                      <td className="text-end pe-4">
                        <button
                          type="button"
                          disabled={loadingClassId !== null}
                          onClick={() => handleViewClassStudents(cls.classId)}
                          className="gl-clv-btn-soft"
                        >
                          {isRowLoading ? (
                            <>
                              <span className="gl-clv-spinner" />
                              Đang tải...
                            </>
                          ) : (
                            <>
                              Danh sách học sinh
                              <Icons.ChevronRight />
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="gl-clv-root">
      <style>{SCOPED_STYLES}</style>
      {content}
    </div>
  );
};

export default TeacherClassListView;