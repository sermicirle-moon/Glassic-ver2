import React, { useState, useEffect } from 'react';
import axios from 'axios';
import useRequest from '../../hooks/use-request';

const ATTENDANCE_OPTIONS = [
  { value: 'PRESENT', label: 'Có mặt', activeClass: 'is-present' },
  { value: 'ABSENT', label: 'Vắng', activeClass: 'is-absent' },
  { value: 'EXCUSED', label: 'Có phép', activeClass: 'is-excused' },
];

const SCOPED_STYLES = `
  .gl-att-root {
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

  .gl-att-card {
    background: #FFFFFF;
    border: 1px solid var(--gl-border);
    border-radius: 16px;
    box-shadow: 0 8px 26px rgba(53, 119, 168, 0.07);
    overflow: hidden;
  }

  .gl-att-header {
    padding: 20px 24px;
    background: linear-gradient(135deg, #F5FAFF 0%, #FFFFFF 65%, #EFF7FD 100%);
    border-bottom: 1px solid var(--gl-border);
  }

  .gl-att-title-icon {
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

  .gl-att-title {
    font-size: 18px;
    font-weight: 700;
    color: var(--gl-text);
    letter-spacing: -0.01em;
    margin: 0;
  }

  .gl-att-subtitle {
    font-size: 13px;
    color: var(--gl-muted);
    margin-top: 2px;
  }

  .gl-att-stats-3 {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
    padding: 16px 24px;
    background: #FFFFFF;
    border-bottom: 1px solid #E8F1F9;
  }

  .gl-att-stats-4 {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
    flex: 1;
  }

  @media (max-width: 991.98px) {
    .gl-att-stats-4 {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      width: 100%;
    }
  }

  @media (max-width: 767.98px) {
    .gl-att-stats-3 {
      grid-template-columns: 1fr;
    }
    .gl-att-header,
    .gl-att-toolbar,
    .gl-att-topic-wrap,
    .gl-att-footer {
      padding-left: 16px !important;
      padding-right: 16px !important;
    }
  }

  .gl-att-stat-box {
    background: var(--gl-pastel-tint);
    border: 1px solid #E0EDF8;
    border-radius: 12px;
    padding: 12px 14px;
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .gl-att-stat-box.is-compact {
    padding: 9px 12px;
    gap: 10px;
    background: #FFFFFF;
  }

  .gl-att-stat-icon {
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

  .gl-att-stat-icon.is-green {
    background: #EAF8F1;
    border-color: #C2E8D4;
    color: #1B6E4A;
  }

  .gl-att-stat-icon.is-red {
    background: #FDEEEF;
    border-color: #F5C7C9;
    color: #B43235;
  }

  .gl-att-stat-icon.is-amber {
    background: #FEF6E8;
    border-color: #F5DDB4;
    color: #A46212;
  }

  .gl-att-stat-label {
    font-size: 12px;
    color: var(--gl-muted);
    line-height: 1.25;
  }

  .gl-att-stat-value {
    font-size: 18px;
    font-weight: 700;
    color: var(--gl-text);
    line-height: 1.2;
    font-variant-numeric: tabular-nums;
  }

  .gl-att-stat-box.is-compact .gl-att-stat-value {
    font-size: 16px;
  }

  .gl-att-toolbar {
    padding: 14px 24px;
    background: var(--gl-pastel-soft);
    border-bottom: 1px solid var(--gl-border);
  }

  .gl-att-ratio-bar {
    height: 6px;
    width: 100%;
    border-radius: 999px;
    background: #E4EFF8;
    overflow: hidden;
    display: flex;
    margin-top: 12px;
  }

  .gl-att-ratio-seg {
    height: 100%;
    transition: width 0.25s ease;
  }

  .gl-att-select {
    height: 36px;
    padding: 0 32px 0 12px;
    font-size: 13.5px;
    color: var(--gl-text);
    background-color: #FFFFFF;
    border: 1px solid var(--gl-border-strong);
    border-radius: 10px;
    outline: none;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }

  .gl-att-select:focus {
    border-color: var(--gl-accent);
    box-shadow: 0 0 0 3px rgba(106, 170, 214, 0.22);
  }

  .gl-att-input {
    height: 36px;
    padding: 6px 12px;
    font-size: 13.5px;
    color: var(--gl-text);
    background: #FFFFFF;
    border: 1px solid var(--gl-border-strong);
    border-radius: 10px;
    outline: none;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
    width: 100%;
  }

  .gl-att-input::placeholder {
    color: #8BA4BA;
  }

  .gl-att-input:focus {
    border-color: var(--gl-accent);
    box-shadow: 0 0 0 3px rgba(106, 170, 214, 0.22);
  }

  .gl-att-input.is-note {
    height: 34px;
    font-size: 13px;
    border-color: #D7E6F4;
  }

  .gl-att-topic-wrap {
    padding: 16px 24px;
    background: #FFFFFF;
    border-bottom: 1px solid #E8F1F9;
  }

  .gl-att-btn-primary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    height: 36px;
    padding: 0 16px;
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

  .gl-att-btn-primary:hover:not(:disabled) {
    background: var(--gl-primary-hover);
    border-color: var(--gl-primary-hover);
  }

  .gl-att-btn-primary:active:not(:disabled) {
    transform: translateY(1px);
  }

  .gl-att-btn-primary:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .gl-att-btn-primary.is-sm {
    height: 32px;
    padding: 0 13px;
    font-size: 13px;
    border-radius: 9px;
  }

  .gl-att-btn-soft {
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

  .gl-att-btn-soft:hover:not(:disabled) {
    background: #D8ECFA;
    border-color: #9CC7E7;
    color: #1B4E78;
  }

  .gl-att-btn-soft:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .gl-att-btn-soft.is-md {
    height: 36px;
    padding: 0 15px;
    font-size: 13.5px;
    border-radius: 10px;
  }

  .gl-att-btn-ghost {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 36px;
    padding: 0 15px;
    border-radius: 10px;
    border: 1px solid var(--gl-border-strong);
    background: #FFFFFF;
    color: var(--gl-muted);
    font-size: 13.5px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 0.15s ease, color 0.15s ease;
  }

  .gl-att-btn-ghost:hover:not(:disabled) {
    background: var(--gl-pastel-bg);
    color: var(--gl-text);
  }

  .gl-att-btn-ghost:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .gl-att-btn-back {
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

  .gl-att-btn-back:hover {
    background: var(--gl-pastel-bg);
  }

  .gl-att-code-pill {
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
  }

  .gl-att-room-pill {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 3px 9px;
    border-radius: 7px;
    background: #F4F8FC;
    color: #4D6A85;
    border: 1px solid #DCE8F4;
    font-size: 12.5px;
    font-weight: 500;
    white-space: nowrap;
  }

  .gl-att-meta-chip {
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

  .gl-att-meta-chip strong {
    color: var(--gl-text);
    font-weight: 600;
  }

  .gl-att-status {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 600;
    border: 1px solid transparent;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }

  .gl-att-status.is-confirmed {
    background: #EAF8F1;
    color: #1B6E4A;
    border-color: #BCE5D0;
  }

  .gl-att-status.is-pending {
    background: #F2F6FA;
    color: #536B82;
    border-color: #D7E2EC;
  }

  .gl-att-status-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .gl-att-table {
    width: 100%;
    margin: 0;
    border-collapse: separate;
    border-spacing: 0;
    font-size: 13.5px;
  }

  .gl-att-table thead th {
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

  .gl-att-table tbody td {
    padding: 13px 14px;
    border-bottom: 1px solid #EDF3F9;
    vertical-align: middle;
    color: var(--gl-text);
  }

  .gl-att-table tbody tr:last-child td {
    border-bottom: none;
  }

  .gl-att-table tbody tr {
    transition: background-color 0.12s ease;
  }

  .gl-att-table tbody tr:hover {
    background: var(--gl-pastel-soft);
  }

  .gl-att-num {
    font-variant-numeric: tabular-nums;
  }

  .gl-att-avatar {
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

  .gl-att-segmented {
    display: inline-flex;
    padding: 3px;
    border-radius: 10px;
    background: #F1F6FB;
    border: 1px solid var(--gl-border);
    gap: 3px;
  }

  .gl-att-seg-btn {
    height: 30px;
    min-width: 74px;
    padding: 0 11px;
    border: none;
    border-radius: 7px;
    background: transparent;
    color: #4D6A85;
    font-size: 12.5px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
  }

  .gl-att-seg-btn:hover:not(.is-present):not(.is-absent):not(.is-excused) {
    background: #E2EEF9;
    color: var(--gl-text);
  }

  .gl-att-seg-btn.is-present {
    background: #1F8358;
    color: #FFFFFF;
    box-shadow: 0 2px 6px rgba(31, 131, 88, 0.25);
  }

  .gl-att-seg-btn.is-absent {
    background: #C64545;
    color: #FFFFFF;
    box-shadow: 0 2px 6px rgba(198, 69, 69, 0.24);
  }

  .gl-att-seg-btn.is-excused {
    background: #B06A16;
    color: #FFFFFF;
    box-shadow: 0 2px 6px rgba(176, 106, 22, 0.24);
  }

  .gl-att-footer {
    padding: 16px 24px;
    background: var(--gl-pastel-soft);
    border-top: 1px solid var(--gl-border);
    display: flex;
    justify-content: flex-end;
    gap: 10px;
  }

  .gl-att-alert {
    margin: 14px 24px 0;
    padding: 10px 14px;
    border-radius: 10px;
    font-size: 13px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .gl-att-alert.is-error {
    background: #FDEEEF;
    border: 1px solid #F5C7C9;
    color: #9E2A2B;
  }

  .gl-att-alert.is-success {
    background: #EAF8F1;
    border: 1px solid #BCE5D0;
    color: #1B6E4A;
  }

  .gl-att-close-btn {
    border: none;
    background: transparent;
    color: inherit;
    padding: 2px;
    border-radius: 6px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    opacity: 0.75;
    cursor: pointer;
  }

  .gl-att-close-btn:hover {
    opacity: 1;
    background: rgba(0, 0, 0, 0.05);
  }

  .gl-att-empty {
    padding: 44px 20px;
    text-align: center;
    color: var(--gl-muted);
  }

  .gl-att-empty-icon {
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

  .gl-att-spinner {
    width: 14px;
    height: 14px;
    border: 2px solid currentColor;
    border-right-color: transparent;
    border-radius: 50%;
    display: inline-block;
    animation: gl-att-spin 0.65s linear infinite;
  }

  @keyframes gl-att-spin {
    to { transform: rotate(360deg); }
  }

  .gl-att-skeleton {
    height: 14px;
    border-radius: 6px;
    background: linear-gradient(90deg, #EDF4FB 25%, #E0EDF8 50%, #EDF4FB 75%);
    background-size: 200% 100%;
    animation: gl-att-shimmer 1.3s ease-in-out infinite;
  }

  @keyframes gl-att-shimmer {
    0% { background-position: 200% 0; }
    100% { background-position: -200% 0; }
  }
`;

const Icons = {
  ClipboardCheck: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <path d="m9 14 2 2 4-4" />
    </svg>
  ),
  Calendar: ({ size = 14 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  ),
  Clock: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  ),
  MapPin: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  ),
  Users: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  CheckCircle: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  ),
  XCircle: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <line x1="15" y1="9" x2="9" y2="15" />
      <line x1="9" y1="9" x2="15" y2="15" />
    </svg>
  ),
  FileCheck: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <path d="m9 15 2 2 4-4" />
    </svg>
  ),
  Pending: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 15 14" />
    </svg>
  ),
  CheckDouble: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 6 7 17l-5-5" />
      <path d="m22 10-7.5 7.5L13 16" />
    </svg>
  ),
  Check: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  ),
  ArrowLeft: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="12 19 5 12 12 5" />
    </svg>
  ),
  Close: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  ),
  Alert: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  ),
  BookOpen: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
    </svg>
  ),
};

const getNameInitial = (fullName) => {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return parts[parts.length - 1].charAt(0).toUpperCase();
};

const TeacherAttendanceView = () => {
  const [schedules, setSchedules] = useState([]);
  const [loadingSchedules, setLoadingSchedules] = useState(true);
  const [listError, setListError] = useState('');

  // Bộ lọc danh sách buổi học
  const [selectedClassFilter, setSelectedClassFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // State khi mở chi tiết 1 buổi học để điểm danh
  const [activeSchedule, setActiveSchedule] = useState(null);
  const [lessonTopic, setLessonTopic] = useState('');
  const [records, setRecords] = useState([]);
  const [loadingScheduleId, setLoadingScheduleId] = useState(null);
  const [saveSuccess, setSaveSuccess] = useState('');

  const fetchSchedules = async () => {
    setLoadingSchedules(true);
    setListError('');
    try {
      const { data } = await axios.get('/api/users/teachers/me/schedules');
      setSchedules(data);
    } catch (err) {
      setListError('Không thể tải danh sách lịch học.');
    } finally {
      setLoadingSchedules(false);
    }
  };

  useEffect(() => {
    fetchSchedules();
  }, []);

  const handleOpenSchedule = async (scheduleId) => {
    setLoadingScheduleId(scheduleId);
    setSaveSuccess('');
    setListError('');

    try {
      const { data } = await axios.get(
        `/api/users/teachers/me/schedules/${scheduleId}/attendance`
      );
      setActiveSchedule(data.schedule);
      setLessonTopic(data.schedule?.lessonTopic || '');
      setRecords(data.students || []);
    } catch (err) {
      setListError('Không thể tải danh sách học sinh cho buổi học này.');
    } finally {
      setLoadingScheduleId(null);
    }
  };

  const handleBackToSchedules = () => {
    setActiveSchedule(null);
    setLessonTopic('');
    setRecords([]);
    setSaveSuccess('');
    fetchSchedules();
  };

  const handleStatusChange = (studentId, newStatus) => {
    setSaveSuccess('');
    setRecords((prev) =>
      prev.map((item) =>
        item.studentId === studentId ? { ...item, status: newStatus } : item
      )
    );
  };

  const handleNoteChange = (studentId, newNote) => {
    setSaveSuccess('');
    setRecords((prev) =>
      prev.map((item) =>
        item.studentId === studentId ? { ...item, notes: newNote } : item
      )
    );
  };

  const handleMarkAllPresent = () => {
    setSaveSuccess('');
    setRecords((prev) =>
      prev.map((item) => ({ ...item, status: 'PRESENT' }))
    );
  };

  const {
    doRequest: submitAttendance,
    errors: submitErrors,
    loading: savingAttendance,
  } = useRequest({
    url: activeSchedule
      ? `/api/users/teachers/me/schedules/${activeSchedule.scheduleId}/attendance`
      : '',
    method: 'post',
    body: {
      lessonTopic,
      records: records.map((r) => ({
        studentId: r.studentId,
        status: r.status,
        notes: r.notes,
      })),
    },
    onSuccess: (data) => {
      setActiveSchedule((prev) =>
        prev
          ? {
              ...prev,
              isConfirmed: true,
              lessonTopic: data?.lessonTopic !== undefined ? data.lessonTopic : lessonTopic,
            }
          : prev
      );
      setSaveSuccess('Đã xác nhận và lưu nội dung buổi học cùng dữ liệu điểm danh thành công.');
    },
  });

  const handleConfirmSubmit = async (e) => {
    e.preventDefault();
    setSaveSuccess('');
    await submitAttendance();
  };

  const formatDate = (isoString) => {
    if (!isoString) return '—';
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '—';
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  };

  const formatTimeRange = (startIso, endIso) => {
    if (!startIso || !endIso) return '—';
    const start = new Date(startIso);
    const end = new Date(endIso);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return '—';
    const fmt = (dt) =>
      `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
    return `${fmt(start)} – ${fmt(end)}`;
  };

  let content;

  // CHẾ ĐỘ 2: PHIẾU ĐIỂM DANH CHI TIẾT CHO 1 BUỔI HỌC
  if (activeSchedule) {
    const totalCount = records.length;
    const presentCount = records.filter((r) => r.status === 'PRESENT').length;
    const absentCount = records.filter((r) => r.status === 'ABSENT').length;
    const excusedCount = records.filter((r) => r.status === 'EXCUSED').length;

    const presentPct = totalCount > 0 ? (presentCount / totalCount) * 100 : 0;
    const excusedPct = totalCount > 0 ? (excusedCount / totalCount) * 100 : 0;
    const absentPct = totalCount > 0 ? (absentCount / totalCount) * 100 : 0;

    content = (
      <div className="gl-att-card">
        {/* Header buổi học */}
        <div className="gl-att-header">
          <button
            type="button"
            onClick={handleBackToSchedules}
            className="gl-att-btn-back"
          >
            <Icons.ArrowLeft />
            Quay lại danh sách buổi học
          </button>

          <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
            <div>
              <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                <h5 className="gl-att-title">
                  Điểm danh lớp {activeSchedule.className}
                </h5>
                <span
                  className={`gl-att-status ${
                    activeSchedule.isConfirmed ? 'is-confirmed' : 'is-pending'
                  }`}
                >
                  <span
                    className="gl-att-status-dot"
                    style={{
                      backgroundColor: activeSchedule.isConfirmed ? '#22A06B' : '#8296A8',
                    }}
                  />
                  {activeSchedule.isConfirmed ? 'Đã xác nhận' : 'Chưa điểm danh'}
                </span>
              </div>

              <div className="d-flex flex-wrap align-items-center gap-2">
                <span className="gl-att-meta-chip">
                  <Icons.Calendar size={13} />
                  <strong>{formatDate(activeSchedule.startTime)}</strong>
                </span>
                <span className="gl-att-meta-chip">
                  <Icons.Clock />
                  {formatTimeRange(activeSchedule.startTime, activeSchedule.endTime)}
                </span>
                <span className="gl-att-meta-chip">
                  <Icons.MapPin />
                  {activeSchedule.room || 'Chưa xếp phòng'}
                </span>
                {activeSchedule.lessonTopic && (
                  <span className="gl-att-meta-chip">
                    <Icons.BookOpen />
                    {activeSchedule.lessonTopic}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Thanh thống kê nhanh & thao tác hàng loạt */}
        <div className="gl-att-toolbar">
          <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3">
            <div className="gl-att-stats-4">
              <div className="gl-att-stat-box is-compact">
                <div className="gl-att-stat-icon">
                  <Icons.Users />
                </div>
                <div>
                  <div className="gl-att-stat-label">Tổng sĩ số</div>
                  <div className="gl-att-stat-value">{totalCount}</div>
                </div>
              </div>

              <div className="gl-att-stat-box is-compact">
                <div className="gl-att-stat-icon is-green">
                  <Icons.CheckCircle />
                </div>
                <div>
                  <div className="gl-att-stat-label">Có mặt</div>
                  <div className="gl-att-stat-value" style={{ color: '#1B6E4A' }}>
                    {presentCount}
                  </div>
                </div>
              </div>

              <div className="gl-att-stat-box is-compact">
                <div className="gl-att-stat-icon is-red">
                  <Icons.XCircle />
                </div>
                <div>
                  <div className="gl-att-stat-label">Vắng</div>
                  <div className="gl-att-stat-value" style={{ color: '#B43235' }}>
                    {absentCount}
                  </div>
                </div>
              </div>

              <div className="gl-att-stat-box is-compact">
                <div className="gl-att-stat-icon is-amber">
                  <Icons.FileCheck />
                </div>
                <div>
                  <div className="gl-att-stat-label">Có phép</div>
                  <div className="gl-att-stat-value" style={{ color: '#A46212' }}>
                    {excusedCount}
                  </div>
                </div>
              </div>
            </div>

            {totalCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllPresent}
                className="gl-att-btn-soft is-md align-self-start align-self-lg-center"
              >
                <Icons.CheckDouble />
                Đánh dấu tất cả có mặt
              </button>
            )}
          </div>

          {totalCount > 0 && (
            <div className="gl-att-ratio-bar" aria-label="Tỷ lệ trạng thái điểm danh">
              <div
                className="gl-att-ratio-seg"
                style={{ width: `${presentPct}%`, backgroundColor: '#22A06B' }}
              />
              <div
                className="gl-att-ratio-seg"
                style={{ width: `${excusedPct}%`, backgroundColor: '#D98E2B' }}
              />
              <div
                className="gl-att-ratio-seg"
                style={{ width: `${absentPct}%`, backgroundColor: '#D45454' }}
              />
            </div>
          )}
        </div>

        <form onSubmit={handleConfirmSubmit}>
          {/* Ô nhập / cập nhật Nội dung buổi học */}
          <div className="gl-att-topic-wrap">
            <label
              htmlFor="lesson-topic-input"
              className="form-label fw-semibold mb-2 d-flex align-items-center gap-2"
              style={{ fontSize: '13px', color: '#33526E' }}
            >
              <span style={{ color: '#3577A8', display: 'inline-flex' }}>
                <Icons.BookOpen />
              </span>
              Nội dung buổi học
            </label>
            <input
              id="lesson-topic-input"
              type="text"
              className="gl-att-input"
              placeholder="Nhập nội dung / chủ đề bài giảng của buổi học này..."
              value={lessonTopic}
              onChange={(e) => {
                setSaveSuccess('');
                setLessonTopic(e.target.value);
              }}
            />
          </div>

          {saveSuccess && (
            <div className="gl-att-alert is-success" role="status">
              <div className="d-flex align-items-center gap-2">
                <Icons.CheckCircle />
                <span>{saveSuccess}</span>
              </div>
              <button
                type="button"
                className="gl-att-close-btn"
                aria-label="Đóng thông báo"
                onClick={() => setSaveSuccess('')}
              >
                <Icons.Close />
              </button>
            </div>
          )}

          {submitErrors && (
            <div className="px-4 pt-3">{submitErrors}</div>
          )}

          <div className="table-responsive mt-2">
            <table className="gl-att-table">
              <thead>
                <tr>
                  <th className="ps-4" style={{ width: '58px' }}>STT</th>
                  <th style={{ width: '135px' }}>Mã học sinh</th>
                  <th>Họ và tên</th>
                  <th style={{ width: '268px' }}>Trạng thái điểm danh</th>
                  <th className="pe-4">Ghi chú</th>
                </tr>
              </thead>
              <tbody>
                {records.length === 0 ? (
                  <tr>
                    <td colSpan="5">
                      <div className="gl-att-empty">
                        <div className="gl-att-empty-icon">
                          <Icons.Users />
                        </div>
                        <div className="fw-semibold mb-1" style={{ color: '#1F354D' }}>
                          Lớp hiện chưa có học sinh đang học
                        </div>
                        <div style={{ fontSize: '13px' }}>
                          Danh sách điểm danh sẽ hiển thị khi lớp có học sinh.
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : (
                  records.map((student, index) => (
                    <tr key={student.studentId}>
                      <td className="ps-4 gl-att-num" style={{ color: '#7D9AB4' }}>
                        {index + 1}
                      </td>
                      <td>
                        <span className="gl-att-code-pill">{student.studentId}</span>
                      </td>
                      <td>
                        <div className="d-flex align-items-center gap-2">
                          <span className="gl-att-avatar">
                            {getNameInitial(student.studentName)}
                          </span>
                          <span className="fw-semibold">{student.studentName}</span>
                        </div>
                      </td>
                      <td>
                        <div className="gl-att-segmented" role="group" aria-label={`Điểm danh ${student.studentName}`}>
                          {ATTENDANCE_OPTIONS.map((opt) => {
                            const isSelected = student.status === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                aria-pressed={isSelected}
                                onClick={() => handleStatusChange(student.studentId, opt.value)}
                                className={`gl-att-seg-btn ${isSelected ? opt.activeClass : ''}`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="pe-4">
                        <input
                          type="text"
                          className="gl-att-input is-note"
                          placeholder="Lý do vắng hoặc ghi chú..."
                          value={student.notes ?? ''}
                          onChange={(e) => handleNoteChange(student.studentId, e.target.value)}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {records.length > 0 && (
            <div className="gl-att-footer">
              <button
                type="button"
                onClick={handleBackToSchedules}
                disabled={savingAttendance}
                className="gl-att-btn-ghost"
              >
                Đóng
              </button>
              <button
                type="submit"
                disabled={savingAttendance}
                className="gl-att-btn-primary"
              >
                {savingAttendance ? <span className="gl-att-spinner" /> : <Icons.Check />}
                {savingAttendance ? 'Đang lưu...' : 'Xác nhận điểm danh'}
              </button>
            </div>
          )}
        </form>
      </div>
    );
  } else if (loadingSchedules) {
    content = (
      <div className="gl-att-card">
        <div className="gl-att-header">
          <div className="d-flex align-items-center gap-3">
            <div className="gl-att-title-icon">
              <Icons.ClipboardCheck />
            </div>
            <div>
              <div className="gl-att-skeleton mb-2" style={{ width: '190px', height: '18px' }} />
              <div className="gl-att-skeleton" style={{ width: '280px', height: '12px' }} />
            </div>
          </div>
        </div>
        <div className="p-4 d-flex flex-column gap-3">
          {[1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="gl-att-skeleton"
              style={{ width: '100%', height: '38px', borderRadius: '10px' }}
            />
          ))}
        </div>
      </div>
    );
  } else {
    // CHẾ ĐỘ 1: DANH SÁCH BUỔI HỌC CẦN ĐIỂM DANH
    const uniqueClasses = Array.from(
      new Map(
        schedules
          .filter((s) => s.class?.classId)
          .map((s) => [s.class.classId, s.class])
      ).values()
    );

    const confirmedTotal = schedules.filter((sch) => (sch._count?.attendances ?? 0) > 0).length;
    const pendingTotal = schedules.length - confirmedTotal;

    const filteredSchedules = schedules.filter((sch) => {
      const matchClass =
        selectedClassFilter === 'ALL' || sch.class?.classId === selectedClassFilter;
      const isConfirmed = (sch._count?.attendances ?? 0) > 0;
      const matchStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'CONFIRMED' && isConfirmed) ||
        (statusFilter === 'PENDING' && !isConfirmed);
      return matchClass && matchStatus;
    });

    const hasActiveFilter = selectedClassFilter !== 'ALL' || statusFilter !== 'ALL';

    content = (
      <div className="gl-att-card">
        <div className="gl-att-header d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3">
          <div className="d-flex align-items-center gap-3">
            <div className="gl-att-title-icon">
              <Icons.ClipboardCheck />
            </div>
            <div>
              <h5 className="gl-att-title">Điểm danh lớp học</h5>
              <div className="gl-att-subtitle">
                Chọn buổi học theo lịch giảng dạy để thực hiện điểm danh và xác nhận chuyên cần
              </div>
            </div>
          </div>

          <div className="d-flex flex-column flex-sm-row gap-2">
            <select
              className="form-select gl-att-select"
              style={{ minWidth: '195px' }}
              value={selectedClassFilter}
              onChange={(e) => setSelectedClassFilter(e.target.value)}
            >
              <option value="ALL">Tất cả các lớp</option>
              {uniqueClasses.map((cls) => (
                <option key={cls.classId} value={cls.classId}>
                  {cls.className} ({cls.classId})
                </option>
              ))}
            </select>

            <select
              className="form-select gl-att-select"
              style={{ minWidth: '175px' }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="PENDING">Chưa điểm danh</option>
              <option value="CONFIRMED">Đã điểm danh</option>
            </select>
          </div>
        </div>

        <div className="gl-att-stats-3">
          <div className="gl-att-stat-box">
            <div className="gl-att-stat-icon">
              <Icons.Calendar size={17} />
            </div>
            <div>
              <div className="gl-att-stat-label">Tổng số buổi học</div>
              <div className="gl-att-stat-value">{schedules.length}</div>
            </div>
          </div>

          <div className="gl-att-stat-box">
            <div className="gl-att-stat-icon is-green">
              <Icons.CheckCircle />
            </div>
            <div>
              <div className="gl-att-stat-label">Đã điểm danh</div>
              <div className="gl-att-stat-value">{confirmedTotal}</div>
            </div>
          </div>

          <div className="gl-att-stat-box">
            <div className="gl-att-stat-icon" style={{ color: '#5D7790', background: '#F2F6FA', borderColor: '#D7E2EC' }}>
              <Icons.Pending />
            </div>
            <div>
              <div className="gl-att-stat-label">Chưa điểm danh</div>
              <div className="gl-att-stat-value">{pendingTotal}</div>
            </div>
          </div>
        </div>

        {listError && (
          <div className="gl-att-alert is-error" role="alert">
            <div className="d-flex align-items-center gap-2">
              <Icons.Alert />
              <span>{listError}</span>
            </div>
            <button
              type="button"
              className="gl-att-close-btn"
              aria-label="Đóng thông báo lỗi"
              onClick={() => setListError('')}
            >
              <Icons.Close />
            </button>
          </div>
        )}

        <div className="gl-att-toolbar d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div className="fw-semibold" style={{ fontSize: '13.5px', color: '#42607A' }}>
            Hiển thị {filteredSchedules.length}/{schedules.length} buổi học
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                setSelectedClassFilter('ALL');
                setStatusFilter('ALL');
              }}
              className="gl-att-btn-soft"
              style={{ height: '30px', fontSize: '12.5px' }}
            >
              <Icons.Close />
              Xóa bộ lọc
            </button>
          )}
        </div>

        <div className="table-responsive">
          <table className="gl-att-table">
            <thead>
              <tr>
                <th className="ps-4" style={{ width: '58px' }}>STT</th>
                <th>Ngày học</th>
                <th>Ca học</th>
                <th>Lớp học</th>
                <th>Nội dung bài học</th>
                <th>Phòng</th>
                <th>Trạng thái</th>
                <th className="text-end pe-4">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredSchedules.length === 0 ? (
                <tr>
                  <td colSpan="8">
                    <div className="gl-att-empty">
                      <div className="gl-att-empty-icon">
                        <Icons.Calendar size={22} />
                      </div>
                      <div className="fw-semibold mb-1" style={{ color: '#1F354D' }}>
                        Chưa có buổi học nào phù hợp
                      </div>
                      <div style={{ fontSize: '13px' }}>
                        {hasActiveFilter
                          ? 'Thử thay đổi bộ lọc lớp học hoặc trạng thái điểm danh.'
                          : 'Các buổi học theo lịch giảng dạy sẽ xuất hiện tại đây.'}
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredSchedules.map((sch, index) => {
                  const recordedCount = sch._count?.attendances ?? 0;
                  const totalStudents = sch.class?._count?.enrollments ?? 0;
                  const isConfirmed = recordedCount > 0;
                  const isRowLoading = loadingScheduleId === sch.scheduleId;

                  return (
                    <tr key={sch.scheduleId}>
                      <td className="ps-4 gl-att-num" style={{ color: '#7D9AB4' }}>
                        {index + 1}
                      </td>
                      <td className="gl-att-num fw-semibold" style={{ whiteSpace: 'nowrap' }}>
                        {formatDate(sch.startTime)}
                      </td>
                      <td className="gl-att-num" style={{ color: '#4E6B86', whiteSpace: 'nowrap' }}>
                        <span className="d-inline-flex align-items-center gap-1">
                          <Icons.Clock />
                          {formatTimeRange(sch.startTime, sch.endTime)}
                        </span>
                      </td>
                      <td>
                        <div className="d-flex flex-wrap align-items-center gap-2">
                          <span className="fw-semibold">{sch.class?.className}</span>
                          {sch.class?.classId && (
                            <span className="gl-att-code-pill">{sch.class.classId}</span>
                          )}
                        </div>
                      </td>
                      <td style={{ color: sch.lessonTopic ? '#1F354D' : '#8BA4BA' }}>
                        {sch.lessonTopic || 'Chưa cập nhật'}
                      </td>
                      <td>
                        {sch.room ? (
                          <span className="gl-att-room-pill">
                            <Icons.MapPin />
                            {sch.room}
                          </span>
                        ) : (
                          <span style={{ color: '#8BA4BA' }}>—</span>
                        )}
                      </td>
                      <td>
                        <span
                          className={`gl-att-status ${
                            isConfirmed ? 'is-confirmed' : 'is-pending'
                          }`}
                        >
                          <span
                            className="gl-att-status-dot"
                            style={{ backgroundColor: isConfirmed ? '#22A06B' : '#8296A8' }}
                          />
                          {isConfirmed
                            ? `Đã điểm danh (${recordedCount}/${totalStudents})`
                            : 'Chưa điểm danh'}
                        </span>
                      </td>
                      <td className="text-end pe-4">
                        <button
                          type="button"
                          disabled={loadingScheduleId !== null}
                          onClick={() => handleOpenSchedule(sch.scheduleId)}
                          className={
                            isConfirmed ? 'gl-att-btn-soft' : 'gl-att-btn-primary is-sm'
                          }
                        >
                          {isRowLoading ? (
                            <>
                              <span className="gl-att-spinner" />
                              Đang tải...
                            </>
                          ) : isConfirmed ? (
                            'Xem / Sửa'
                          ) : (
                            'Điểm danh'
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
    <div className="gl-att-root">
      <style>{SCOPED_STYLES}</style>
      {content}
    </div>
  );
};

export default TeacherAttendanceView;