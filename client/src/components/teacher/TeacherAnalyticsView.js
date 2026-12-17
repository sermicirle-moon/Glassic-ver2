import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';

const RISK_BADGE_MAP = {
  HIGH: {
    label: 'Nguy cơ rớt cao',
    bg: '#FDEEEF',
    color: '#9E2A2B',
    border: '#F5C7C9',
    dot: '#D14343',
    barColor: '#D45454',
    chipBg: '#FFF4F4',
    chipBorder: '#F2C9CC',
    chipColor: '#952A2C',
  },
  MEDIUM: {
    label: 'Cần theo dõi',
    bg: '#FEF6E8',
    color: '#9A5B13',
    border: '#F5DDB4',
    dot: '#D9822B',
    barColor: '#E09A3A',
    chipBg: '#FFF9EF',
    chipBorder: '#F3DFBC',
    chipColor: '#8B5414',
  },
  LOW: {
    label: 'An toàn (Đậu)',
    bg: '#EAF8F1',
    color: '#1B6E4A',
    border: '#BCE5D0',
    dot: '#22A06B',
    barColor: '#279B6A',
    chipBg: '#F2F7FC',
    chipBorder: '#D7E6F4',
    chipColor: '#3B5B78',
  },
};

const getDistBarColor = (label) => {
  const lower = String(label || '').toLowerCase();
  if (lower.includes('xuất sắc')) return '#1A9866';
  if (lower.includes('giỏi')) return '#28A677';
  if (lower.includes('khá')) return '#3577A8';
  if (lower.includes('trung bình')) return '#D99130';
  if (lower.includes('yếu') || lower.includes('kém')) return '#D45454';
  return '#5B9BD0';
};

const getNameInitial = (fullName) => {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return parts[parts.length - 1].charAt(0).toUpperCase();
};

const formatScore = (value, digits = 2) => {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (Number.isNaN(num)) return '—';
  return num.toFixed(digits);
};

const clampPercent = (value) => {
  const num = Number(value);
  if (Number.isNaN(num)) return 0;
  return Math.min(Math.max(num, 0), 100);
};

const SCOPED_STYLES = `
  .gl-anl-root {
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

  .gl-anl-card {
    background: #FFFFFF;
    border: 1px solid var(--gl-border);
    border-radius: 16px;
    box-shadow: 0 8px 26px rgba(53, 119, 168, 0.07);
    overflow: hidden;
  }

  .gl-anl-card-pad {
    padding: 20px 24px;
  }

  .gl-anl-header {
    padding: 20px 24px;
    background: linear-gradient(135deg, #F5FAFF 0%, #FFFFFF 65%, #EFF7FD 100%);
  }

  .gl-anl-header.has-divider {
    border-bottom: 1px solid var(--gl-border);
  }

  .gl-anl-title-icon {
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

  .gl-anl-title {
    font-size: 18px;
    font-weight: 700;
    color: var(--gl-text);
    letter-spacing: -0.01em;
    margin: 0;
  }

  .gl-anl-subtitle {
    font-size: 13px;
    color: var(--gl-muted);
    margin-top: 3px;
  }

  .gl-anl-section-title {
    font-size: 15px;
    font-weight: 700;
    color: var(--gl-text);
    margin: 0;
  }

  .gl-anl-section-sub {
    font-size: 12.5px;
    color: var(--gl-muted);
    margin-top: 2px;
  }

  .gl-anl-select {
    height: 38px;
    padding: 0 34px 0 12px;
    font-size: 13.5px;
    color: var(--gl-text);
    background-color: #FFFFFF;
    border: 1px solid var(--gl-border-strong);
    border-radius: 10px;
    outline: none;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }

  .gl-anl-select:focus {
    border-color: var(--gl-accent);
    box-shadow: 0 0 0 3px rgba(106, 170, 214, 0.22);
  }

  .gl-anl-status-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 3px 10px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 600;
    border: 1px solid transparent;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }

  .gl-anl-status-pill.is-online {
    background: #EAF8F1;
    border-color: #BCE5D0;
    color: #1B6E4A;
  }

  .gl-anl-status-pill.is-fallback {
    background: #F1F6FB;
    border-color: #D7E2EC;
    color: #506980;
  }

  .gl-anl-status-pill.is-completed {
    background: #EDF2F7;
    border-color: #CFDCE8;
    color: #465E75;
  }

  .gl-anl-pulse-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #22A06B;
    box-shadow: 0 0 0 3px rgba(34, 160, 107, 0.18);
    animation: gl-anl-pulse 2.2s ease-in-out infinite;
    flex-shrink: 0;
  }

  @keyframes gl-anl-pulse {
    0%, 100% {
      box-shadow: 0 0 0 2px rgba(34, 160, 107, 0.2);
    }
    50% {
      box-shadow: 0 0 0 4px rgba(34, 160, 107, 0.08);
    }
  }

  .gl-anl-kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 14px;
  }

  @media (max-width: 1199.98px) {
    .gl-anl-kpi-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (max-width: 575.98px) {
    .gl-anl-kpi-grid {
      grid-template-columns: 1fr;
    }
  }

  .gl-anl-kpi-card {
    background: #FFFFFF;
    border: 1px solid var(--gl-border);
    border-radius: 15px;
    padding: 18px 20px;
    box-shadow: 0 6px 20px rgba(53, 119, 168, 0.055);
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 10px;
    min-width: 0;
  }

  .gl-anl-kpi-card.is-danger {
    border-color: #F2C9CC;
    background: linear-gradient(180deg, #FFF9F9 0%, #FFFFFF 55%);
  }

  .gl-anl-kpi-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
  }

  .gl-anl-kpi-label {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--gl-muted);
    line-height: 1.3;
  }

  .gl-anl-kpi-icon {
    width: 36px;
    height: 36px;
    border-radius: 10px;
    background: var(--gl-pastel-bg);
    border: 1px solid #C8E1F4;
    color: var(--gl-primary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .gl-anl-kpi-icon.is-green {
    background: #EAF8F1;
    border-color: #C2E8D4;
    color: #1B6E4A;
  }

  .gl-anl-kpi-icon.is-red {
    background: #FDEEEF;
    border-color: #F5C7C9;
    color: #B43235;
  }

  .gl-anl-kpi-value {
    font-size: 26px;
    font-weight: 700;
    color: var(--gl-text);
    line-height: 1.15;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.02em;
  }

  .gl-anl-kpi-value.is-danger {
    color: #B43235;
  }

  .gl-anl-kpi-sub {
    font-size: 12px;
    color: var(--gl-muted);
    line-height: 1.35;
    font-variant-numeric: tabular-nums;
  }

  .gl-anl-mini-track {
    width: 100%;
    height: 5px;
    border-radius: 999px;
    background: #E8F1F9;
    overflow: hidden;
  }

  .gl-anl-mini-track.is-red {
    background: #F8E3E4;
  }

  .gl-anl-mini-fill {
    height: 100%;
    border-radius: 999px;
    transition: width 0.3s ease;
  }

  .gl-anl-dist-row {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .gl-anl-dist-meta {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    font-size: 13px;
  }

  .gl-anl-dist-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .gl-anl-dist-count {
    font-size: 12.5px;
    color: var(--gl-muted);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .gl-anl-dist-track {
    width: 100%;
    height: 9px;
    border-radius: 999px;
    background: #EDF4FB;
    overflow: hidden;
  }

  .gl-anl-dist-fill {
    height: 100%;
    border-radius: 999px;
    transition: width 0.3s ease;
  }

  .gl-anl-legend {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    font-size: 12px;
    color: var(--gl-muted);
  }

  .gl-anl-legend-item {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    white-space: nowrap;
  }

  .gl-anl-legend-swatch {
    width: 10px;
    height: 10px;
    border-radius: 3px;
    display: inline-block;
  }

  .gl-anl-chart-scroll {
    width: 100%;
    overflow-x: auto;
    padding-bottom: 4px;
  }

  .gl-anl-chart-inner {
    padding-top: 24px;
  }

  .gl-anl-plot-area {
    position: relative;
    margin-left: 38px;
    height: 152px;
    border-bottom: 1px solid #C9DCEE;
  }

  .gl-anl-gridline {
    position: absolute;
    left: 0;
    right: 0;
    border-top: 1px dashed #E2EDF7;
    pointer-events: none;
  }

  .gl-anl-gridline.is-zero {
    border-top: none;
  }

  .gl-anl-gridline.is-threshold {
    border-top: 1px dashed rgba(212, 84, 84, 0.55);
  }

  .gl-anl-tick-label {
    position: absolute;
    left: -38px;
    width: 32px;
    text-align: right;
    font-size: 10.5px;
    color: #7D9AB4;
    transform: translateY(-50%);
    font-variant-numeric: tabular-nums;
  }

  .gl-anl-gridline.is-threshold .gl-anl-tick-label {
    color: #B94848;
    font-weight: 700;
  }

  .gl-anl-vbars-row {
    position: relative;
    z-index: 2;
    display: flex;
    align-items: flex-end;
    height: 100%;
    gap: 6px;
    padding: 0 6px;
  }

  .gl-anl-vbar-slot {
    position: relative;
    flex: 1;
    min-width: 24px;
    height: 100%;
    cursor: default;
  }

  .gl-anl-vbar-val {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    font-size: 10.5px;
    font-weight: 600;
    color: #4D6A85;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }

  .gl-anl-vbar-val.is-low {
    color: #B43235;
  }

  .gl-anl-vbar {
    position: absolute;
    bottom: 0;
    left: 50%;
    transform: translateX(-50%);
    width: 68%;
    max-width: 30px;
    min-width: 14px;
    border-radius: 6px 6px 2px 2px;
    transition: height 0.25s ease, filter 0.15s ease;
  }

  .gl-anl-vbar.is-ok {
    background: linear-gradient(180deg, #5BA3D6 0%, #3577A8 100%);
  }

  .gl-anl-vbar.is-low {
    background: linear-gradient(180deg, #E27A7A 0%, #C84646 100%);
  }

  .gl-anl-vbar-slot:hover .gl-anl-vbar {
    filter: brightness(0.92);
  }

  .gl-anl-xlabels-row {
    display: flex;
    margin-left: 38px;
    gap: 6px;
    padding: 8px 6px 0;
  }

  .gl-anl-xlabel {
    flex: 1;
    min-width: 24px;
    text-align: center;
    font-size: 11px;
    font-weight: 600;
    color: #5F7991;
    font-variant-numeric: tabular-nums;
  }

  .gl-anl-toolbar {
    padding: 14px 24px;
    background: var(--gl-pastel-soft);
    border-bottom: 1px solid var(--gl-border);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .gl-anl-segmented {
    display: inline-flex;
    flex-wrap: wrap;
    padding: 3px;
    border-radius: 10px;
    background: #FFFFFF;
    border: 1px solid var(--gl-border-strong);
    gap: 3px;
  }

  .gl-anl-seg-btn {
    height: 30px;
    padding: 0 11px;
    border: none;
    border-radius: 7px;
    background: transparent;
    color: #4D6A85;
    font-size: 12.5px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    font-variant-numeric: tabular-nums;
    transition: background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
  }

  .gl-anl-seg-btn:hover:not(.is-active) {
    background: var(--gl-pastel-bg);
    color: var(--gl-text);
  }

  .gl-anl-seg-btn.is-active {
    background: var(--gl-primary);
    color: #FFFFFF;
    box-shadow: 0 2px 6px rgba(53, 119, 168, 0.25);
  }

  .gl-anl-seg-btn.is-active.is-danger {
    background: #C64545;
    box-shadow: 0 2px 6px rgba(198, 69, 69, 0.24);
  }

  .gl-anl-seg-btn.is-active.is-green {
    background: #1F8358;
    box-shadow: 0 2px 6px rgba(31, 131, 88, 0.24);
  }

  .gl-anl-search-wrap {
    position: relative;
    width: 100%;
    max-width: 245px;
  }

  .gl-anl-search-icon {
    position: absolute;
    left: 11px;
    top: 50%;
    transform: translateY(-50%);
    color: #7D9AB4;
    pointer-events: none;
    display: inline-flex;
  }

  .gl-anl-search {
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

  .gl-anl-search::placeholder {
    color: #8BA4BA;
  }

  .gl-anl-search:focus {
    border-color: var(--gl-accent);
    box-shadow: 0 0 0 3px rgba(106, 170, 214, 0.22);
  }

  .gl-anl-clear-btn {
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

  .gl-anl-clear-btn:hover {
    background: var(--gl-pastel-bg);
    color: var(--gl-text);
  }

  .gl-anl-btn-soft {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 32px;
    padding: 0 13px;
    border-radius: 9px;
    border: 1px solid #C2DDF2;
    background: var(--gl-pastel-bg);
    color: #24608F;
    font-size: 12.5px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  }

  .gl-anl-btn-soft:hover {
    background: #D8ECFA;
    border-color: #9CC7E7;
    color: #1B4E78;
  }

  .gl-anl-table {
    width: 100%;
    margin: 0;
    border-collapse: separate;
    border-spacing: 0;
    font-size: 13.5px;
  }

  .gl-anl-table thead th {
    background: #F3F8FD;
    color: #4D6A85;
    font-size: 11.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    padding: 12px 13px;
    border-bottom: 1px solid var(--gl-border);
    white-space: nowrap;
  }

  .gl-anl-table tbody td {
    padding: 13px 13px;
    border-bottom: 1px solid #EDF3F9;
    vertical-align: middle;
    color: var(--gl-text);
  }

  .gl-anl-table tbody tr:last-child td {
    border-bottom: none;
  }

  .gl-anl-table tbody tr {
    transition: background-color 0.12s ease;
  }

  .gl-anl-table tbody tr:hover {
    background: var(--gl-pastel-soft);
  }

  .gl-anl-code-pill {
    display: inline-flex;
    align-items: center;
    padding: 3px 8px;
    border-radius: 7px;
    background: #EDF5FC;
    color: #26608E;
    border: 1px solid #CEE2F3;
    font-size: 12px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .gl-anl-avatar {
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

  .gl-anl-meta-sub {
    font-size: 11.5px;
    color: var(--gl-muted);
    margin-top: 2px;
    font-variant-numeric: tabular-nums;
  }

  .gl-anl-num {
    font-variant-numeric: tabular-nums;
  }

  .gl-anl-spark {
    display: flex;
    align-items: flex-end;
    gap: 3px;
    height: 22px;
  }

  .gl-anl-spark-bar {
    width: 7px;
    border-radius: 2px 2px 1px 1px;
    transition: height 0.2s ease;
  }

  .gl-anl-prob-track {
    flex: 1;
    height: 7px;
    border-radius: 999px;
    background: #E9F2FA;
    overflow: hidden;
    min-width: 68px;
  }

  .gl-anl-prob-fill {
    height: 100%;
    border-radius: 999px;
    transition: width 0.25s ease;
  }

  .gl-anl-risk-badge {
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

  .gl-anl-risk-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .gl-anl-reason-chip {
    display: inline-flex;
    align-items: center;
    padding: 2px 8px;
    border-radius: 6px;
    border: 1px solid transparent;
    font-size: 11.5px;
    font-weight: 500;
    line-height: 1.4;
  }

  .gl-anl-alert {
    padding: 11px 14px;
    border-radius: 11px;
    font-size: 13px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .gl-anl-alert.is-error {
    background: #FDEEEF;
    border: 1px solid #F5C7C9;
    color: #9E2A2B;
  }

  .gl-anl-close-btn {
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
    flex-shrink: 0;
  }

  .gl-anl-close-btn:hover {
    opacity: 1;
    background: rgba(0, 0, 0, 0.05);
  }

  .gl-anl-empty {
    padding: 44px 20px;
    text-align: center;
    color: var(--gl-muted);
  }

  .gl-anl-empty-icon {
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

  .gl-anl-skeleton {
    height: 14px;
    border-radius: 6px;
    background: linear-gradient(90deg, #EDF4FB 25%, #E0EDF8 50%, #EDF4FB 75%);
    background-size: 200% 100%;
    animation: gl-anl-shimmer 1.3s ease-in-out infinite;
  }

  @keyframes gl-anl-shimmer {
    0% { background-position: 200% 0; }
    100% { background-position: -200% 0; }
  }

  @media (max-width: 767.98px) {
    .gl-anl-header,
    .gl-anl-card-pad,
    .gl-anl-toolbar {
      padding-left: 16px;
      padding-right: 16px;
    }
  }
`;

const Icons = {
  BarChart: ({ size = 20 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="18" y1="20" x2="18" y2="10" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
    </svg>
  ),
  Users: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  CalendarCheck: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
      <path d="m9 16 2 2 4-4" />
    </svg>
  ),
  Award: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="8" r="6" />
      <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
    </svg>
  ),
  AlertTriangle: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  ),
  Cpu: () => (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <rect x="9" y="9" width="6" height="6" />
      <line x1="9" y1="1" x2="9" y2="4" />
      <line x1="15" y1="1" x2="15" y2="4" />
      <line x1="9" y1="20" x2="9" y2="23" />
      <line x1="15" y1="20" x2="15" y2="23" />
      <line x1="20" y1="9" x2="23" y2="9" />
      <line x1="20" y1="14" x2="23" y2="14" />
      <line x1="1" y1="9" x2="4" y2="9" />
      <line x1="1" y1="14" x2="4" y2="14" />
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
  Alert: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  ),
  CheckCircle: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  ),
  Refresh: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="23 4 23 10 17 10" />
      <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
    </svg>
  ),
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
  const fetchAnalytics = useCallback(async (targetClassId) => {
    if (!targetClassId) return;
    setLoadingAnalytics(true);
    setError('');
    try {
      const { data } = await axios.get(
        `/api/users/teachers/me/classes/${encodeURIComponent(targetClassId)}/analytics`
      );
      setAnalytics(data);
    } catch (err) {
      setAnalytics(null);
      setError('Không thể tải dữ liệu phân tích và dự đoán của lớp này.');
    } finally {
      setLoadingAnalytics(false);
    }
  }, []);

  useEffect(() => {
    fetchAnalytics(selectedClassId);
  }, [selectedClassId, fetchAnalytics]);

  let content;

  if (loadingClasses) {
    content = (
      <div className="gl-anl-card">
        <div className="gl-anl-header">
          <div className="d-flex align-items-center gap-3">
            <div className="gl-anl-title-icon">
              <Icons.BarChart />
            </div>
            <div>
              <div className="gl-anl-skeleton mb-2" style={{ width: '250px', height: '18px' }} />
              <div className="gl-anl-skeleton" style={{ width: '320px', height: '12px' }} />
            </div>
          </div>
        </div>
        <div className="p-4 d-flex flex-column gap-3">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="gl-anl-skeleton"
              style={{ width: '100%', height: '42px', borderRadius: '10px' }}
            />
          ))}
        </div>
      </div>
    );
  } else if (classes.length === 0) {
    content = (
      <div className="gl-anl-card">
        <div className="gl-anl-header has-divider">
          <div className="d-flex align-items-center gap-3">
            <div className="gl-anl-title-icon">
              <Icons.BarChart />
            </div>
            <div>
              <h5 className="gl-anl-title">Báo cáo thống kê & Cảnh báo sớm</h5>
              <div className="gl-anl-subtitle">
                Phân tích chuyên cần, tương tác và dự đoán kết quả học tập 12 tuần đầu
              </div>
            </div>
          </div>
        </div>
        <div className="gl-anl-empty">
          <div className="gl-anl-empty-icon">
            <Icons.BarChart size={22} />
          </div>
          <div className="fw-semibold mb-1" style={{ color: '#1F354D' }}>
            Chưa có lớp học được phân công
          </div>
          <div style={{ fontSize: '13px' }}>
            Bạn chưa được phân công phụ trách lớp học nào.
          </div>
        </div>
      </div>
    );
  } else {
    const selectedClass = classes.find((c) => c.classId === selectedClassId);
    const kpis = analytics?.kpis || {};
    const scoreDistribution = analytics?.charts?.scoreDistribution || [];
    const weeklyTrend = analytics?.charts?.weeklyAttendanceTrend || [];
    const students = analytics?.students || [];

    const maxDistCount = Math.max(...scoreDistribution.map((d) => d.count || 0), 1);
    const totalDistCount = scoreDistribution.reduce((sum, d) => sum + (d.count || 0), 0);

    const totalStudentsCount = kpis.totalStudents ?? students.length;
    const atRiskCount = kpis.atRiskCount ?? 0;
    const highRiskCount = kpis.highRiskCount ?? 0;
    const mediumRiskCount = kpis.mediumRiskCount ?? 0;
    const safeCount = Math.max(students.length - atRiskCount, 0);
    const atRiskRatePct = clampPercent(kpis.atRiskRate ?? 0);
    const avgAttRatePct =
      kpis.avgAttendanceRate !== null && kpis.avgAttendanceRate !== undefined
        ? clampPercent(kpis.avgAttendanceRate)
        : null;

    const filteredStudents = students.filter((st) => {
      if (riskFilter === 'AT_RISK' && !st.isAtRisk) return false;
      if (riskFilter === 'HIGH' && st.riskLevel !== 'HIGH') return false;
      if (riskFilter === 'LOW' && st.riskLevel !== 'LOW') return false;

      const kw = searchTerm.toLowerCase().trim();
      if (!kw) return true;
      return (
        String(st.studentId || '').toLowerCase().includes(kw) ||
        String(st.studentName || '').toLowerCase().includes(kw)
      );
    });

    const hasActiveFilter = riskFilter !== 'ALL' || searchTerm.trim() !== '';

    content = (
      <div className="d-flex flex-column gap-3">
        {/* Thanh tiêu đề & Bộ chọn lớp */}
        <div className="gl-anl-card">
          <div className="gl-anl-header d-flex flex-column flex-xl-row justify-content-between align-items-xl-center gap-3">
            <div className="d-flex align-items-start gap-3">
              <div className="gl-anl-title-icon">
                <Icons.BarChart />
              </div>
              <div>
                <div className="d-flex flex-wrap align-items-center gap-2">
                  <h5 className="gl-anl-title">
                    Báo cáo thống kê & Dự đoán kết quả học tập (12 tuần)
                  </h5>
                  {selectedClass?.status === 'COMPLETED' && (
                    <span className="gl-anl-status-pill is-completed">
                      Đã hoàn thành
                    </span>
                  )}
                  {analytics && (
                    <span
                      className={`gl-anl-status-pill ${
                        analytics.mlServiceOnline ? 'is-online' : 'is-fallback'
                      }`}
                    >
                      {analytics.mlServiceOnline ? (
                        <>
                          <span className="gl-anl-pulse-dot" />
                          XGBoost AI Online (Ngưỡng {analytics.threshold}%)
                        </>
                      ) : (
                        <>
                          <Icons.Cpu />
                          Chế độ đánh giá dự phòng
                        </>
                      )}
                    </span>
                  )}
                </div>
                <div className="gl-anl-subtitle">
                  Phân tích hành vi tương tác bài đăng, chuyên cần và điểm số 12 tuần đầu để cảnh báo sớm nguy cơ rớt môn
                </div>
              </div>
            </div>

            <div style={{ minWidth: '260px' }}>
              <select
                className="form-select gl-anl-select w-100"
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
              >
                {classes.map((cls) => (
                  <option key={cls.classId} value={cls.classId}>
                    {cls.className} ({cls.classId})
                    {cls.status === 'COMPLETED' ? ' — Đã hoàn thành' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {error && (
          <div className="gl-anl-alert is-error" role="alert">
            <div className="d-flex align-items-center gap-2">
              <Icons.Alert />
              <span>{error}</span>
            </div>
            <div className="d-flex align-items-center gap-2">
              <button
                type="button"
                className="gl-anl-btn-soft"
                style={{ height: '28px', fontSize: '12px' }}
                onClick={() => fetchAnalytics(selectedClassId)}
              >
                <Icons.Refresh />
                Thử lại
              </button>
              <button
                type="button"
                className="gl-anl-close-btn"
                aria-label="Đóng thông báo lỗi"
                onClick={() => setError('')}
              >
                <Icons.Close />
              </button>
            </div>
          </div>
        )}

        {loadingAnalytics ? (
          <div className="d-flex flex-column gap-3">
            <div className="gl-anl-kpi-grid">
              {[1, 2, 3, 4].map((idx) => (
                <div key={idx} className="gl-anl-kpi-card">
                  <div className="gl-anl-skeleton" style={{ width: '58%', height: '12px' }} />
                  <div className="gl-anl-skeleton" style={{ width: '44%', height: '26px' }} />
                  <div className="gl-anl-skeleton" style={{ width: '74%', height: '11px' }} />
                </div>
              ))}
            </div>
            <div className="gl-anl-card p-4">
              <div className="gl-anl-skeleton mb-3" style={{ width: '240px', height: '16px' }} />
              <div className="gl-anl-skeleton mb-2" style={{ width: '100%', height: '38px', borderRadius: '10px' }} />
              <div className="gl-anl-skeleton" style={{ width: '100%', height: '38px', borderRadius: '10px' }} />
            </div>
          </div>
        ) : !analytics ? (
          <div className="gl-anl-card">
            <div className="gl-anl-empty">
              <div className="gl-anl-empty-icon">
                <Icons.BarChart size={22} />
              </div>
              <div className="fw-semibold mb-1" style={{ color: '#1F354D' }}>
                Chưa có dữ liệu phân tích cho lớp này
              </div>
              <div className="mb-3" style={{ fontSize: '13px' }}>
                Vui lòng thử tải lại hoặc chọn một lớp học khác.
              </div>
              <button
                type="button"
                className="gl-anl-btn-soft"
                onClick={() => fetchAnalytics(selectedClassId)}
              >
                <Icons.Refresh />
                Tải lại dữ liệu
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Hàng 4 thẻ KPI tổng quan */}
            <div className="gl-anl-kpi-grid">
              <div className="gl-anl-kpi-card">
                <div className="gl-anl-kpi-top">
                  <span className="gl-anl-kpi-label">Sĩ số lớp học</span>
                  <span className="gl-anl-kpi-icon">
                    <Icons.Users />
                  </span>
                </div>
                <div className="gl-anl-kpi-value">{totalStudentsCount}</div>
                <div className="gl-anl-kpi-sub">Học sinh đang theo học</div>
              </div>

              <div className="gl-anl-kpi-card">
                <div className="gl-anl-kpi-top">
                  <span className="gl-anl-kpi-label">Chuyên cần trung bình</span>
                  <span className="gl-anl-kpi-icon is-green">
                    <Icons.CalendarCheck />
                  </span>
                </div>
                <div className="gl-anl-kpi-value">
                  {avgAttRatePct !== null ? `${kpis.avgAttendanceRate}%` : '—'}
                </div>
                <div>
                  {avgAttRatePct !== null && (
                    <div className="gl-anl-mini-track mb-1">
                      <div
                        className="gl-anl-mini-fill"
                        style={{
                          width: `${avgAttRatePct}%`,
                          background: avgAttRatePct >= 75 ? '#279B6A' : '#D45454',
                        }}
                      />
                    </div>
                  )}
                  <div className="gl-anl-kpi-sub">Tính trên các buổi đã điểm danh</div>
                </div>
              </div>

              <div className="gl-anl-kpi-card">
                <div className="gl-anl-kpi-top">
                  <span className="gl-anl-kpi-label">Điểm giữa kỳ trung bình</span>
                  <span className="gl-anl-kpi-icon">
                    <Icons.Award />
                  </span>
                </div>
                <div className="gl-anl-kpi-value">
                  {formatScore(kpis.avgMidtermScore, 2)}
                </div>
                <div className="gl-anl-kpi-sub">Thang điểm 10</div>
              </div>

              <div className={`gl-anl-kpi-card ${atRiskCount > 0 ? 'is-danger' : ''}`}>
                <div className="gl-anl-kpi-top">
                  <span className="gl-anl-kpi-label">Cảnh báo nguy cơ rớt</span>
                  <span className={`gl-anl-kpi-icon ${atRiskCount > 0 ? 'is-red' : 'is-green'}`}>
                    {atRiskCount > 0 ? <Icons.AlertTriangle /> : <Icons.CheckCircle />}
                  </span>
                </div>
                <div className={`gl-anl-kpi-value ${atRiskCount > 0 ? 'is-danger' : ''}`}>
                  {atRiskCount} / {totalStudentsCount}
                </div>
                <div>
                  <div className="gl-anl-mini-track is-red mb-1">
                    <div
                      className="gl-anl-mini-fill"
                      style={{
                        width: `${atRiskRatePct}%`,
                        background: '#D45454',
                      }}
                    />
                  </div>
                  <div className="gl-anl-kpi-sub">
                    Cao: {highRiskCount} • Theo dõi: {mediumRiskCount} ({kpis.atRiskRate ?? 0}%)
                  </div>
                </div>
              </div>
            </div>

            {/* Khu vực 2 biểu đồ: Phổ điểm & Chuyên cần theo tuần */}
            <div className="row g-3">
              <div className="col-12 col-lg-5">
                <div className="gl-anl-card gl-anl-card-pad h-100 d-flex flex-column">
                  <div className="mb-3">
                    <h6 className="gl-anl-section-title">Phổ điểm xếp loại học lực</h6>
                    <div className="gl-anl-section-sub">
                      Phân bố số lượng học sinh theo từng nhóm học lực
                    </div>
                  </div>

                  {scoreDistribution.length === 0 ? (
                    <div className="gl-anl-empty py-4 my-auto">
                      <div style={{ fontSize: '13px' }}>Chưa có dữ liệu phổ điểm.</div>
                    </div>
                  ) : (
                    <div className="d-flex flex-column gap-3 my-auto">
                      {scoreDistribution.map((item) => {
                        const count = item.count || 0;
                        const widthPct = Math.round((count / maxDistCount) * 100);
                        const sharePct =
                          totalDistCount > 0 ? Math.round((count / totalDistCount) * 100) : 0;
                        const barColor = getDistBarColor(item.label);

                        return (
                          <div key={item.label} className="gl-anl-dist-row">
                            <div className="gl-anl-dist-meta">
                              <span className="d-inline-flex align-items-center gap-2 fw-semibold">
                                <span
                                  className="gl-anl-dist-dot"
                                  style={{ backgroundColor: barColor }}
                                />
                                {item.label}
                              </span>
                              <span className="gl-anl-dist-count">
                                {count} HS ({sharePct}%)
                              </span>
                            </div>
                            <div className="gl-anl-dist-track">
                              <div
                                className="gl-anl-dist-fill"
                                style={{
                                  width: `${count > 0 ? Math.max(widthPct, 4) : 0}%`,
                                  backgroundColor: barColor,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="col-12 col-lg-7">
                <div className="gl-anl-card gl-anl-card-pad h-100 d-flex flex-column">
                  <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
                    <div>
                      <h6 className="gl-anl-section-title">
                        Tỷ lệ tham gia lớp học theo tuần (12 tuần đầu)
                      </h6>
                      <div className="gl-anl-section-sub">
                        Mốc cảnh báo chuyên cần được đánh dấu ở đường 75%
                      </div>
                    </div>

                    <div className="gl-anl-legend">
                      <span className="gl-anl-legend-item">
                        <span
                          className="gl-anl-legend-swatch"
                          style={{ background: '#3577A8' }}
                        />
                        ≥ 75%
                      </span>
                      <span className="gl-anl-legend-item">
                        <span
                          className="gl-anl-legend-swatch"
                          style={{ background: '#D45454' }}
                        />
                        &lt; 75%
                      </span>
                    </div>
                  </div>

                  {weeklyTrend.length === 0 ? (
                    <div className="gl-anl-empty py-4 my-auto">
                      <div style={{ fontSize: '13px' }}>
                        Chưa có dữ liệu điểm danh theo tuần.
                      </div>
                    </div>
                  ) : (
                    <div className="gl-anl-chart-scroll mt-auto">
                      <div
                        className="gl-anl-chart-inner"
                        style={{ minWidth: `${Math.max(weeklyTrend.length * 42, 320)}px` }}
                      >
                        <div className="gl-anl-plot-area">
                          {[100, 75, 50, 25, 0].map((tick) => (
                            <div
                              key={tick}
                              className={`gl-anl-gridline ${
                                tick === 75 ? 'is-threshold' : tick === 0 ? 'is-zero' : ''
                              }`}
                              style={{ bottom: `${tick}%` }}
                            >
                              <span className="gl-anl-tick-label">{tick}%</span>
                            </div>
                          ))}

                          <div className="gl-anl-vbars-row">
                            {weeklyTrend.map((w) => {
                              const rate = clampPercent(w.attendanceRate);
                              const rounded = Math.round(rate);
                              const isOk = rate >= 75;

                              return (
                                <div
                                  key={w.week}
                                  className="gl-anl-vbar-slot"
                                  title={`Tuần ${w.week}: ${rounded}% có mặt (${w.present} có mặt, ${w.absent} vắng)`}
                                >
                                  <span
                                    className={`gl-anl-vbar-val ${isOk ? '' : 'is-low'}`}
                                    style={{ bottom: `calc(${rate}% + 4px)` }}
                                  >
                                    {rounded}%
                                  </span>
                                  <div
                                    className={`gl-anl-vbar ${isOk ? 'is-ok' : 'is-low'}`}
                                    style={{ height: `${Math.max(rate, 3)}%` }}
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        <div className="gl-anl-xlabels-row">
                          {weeklyTrend.map((w) => (
                            <div key={w.week} className="gl-anl-xlabel">
                              T{w.week}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Bảng dự đoán Đậu / Rớt từng học sinh */}
            <div className="gl-anl-card">
              <div className="gl-anl-header has-divider d-flex flex-column flex-xl-row justify-content-between align-items-xl-center gap-3">
                <div>
                  <h6 className="gl-anl-section-title">
                    Danh sách dự đoán kết quả Đậu / Rớt & Yếu tố cảnh báo
                  </h6>
                  <div className="gl-anl-section-sub">
                    Sắp xếp theo xác suất rớt môn từ cao xuống thấp để ưu tiên hỗ trợ kịp thời
                  </div>
                </div>

                <div className="d-flex flex-wrap align-items-center gap-2">
                  <div className="gl-anl-segmented" role="group" aria-label="Lọc theo mức rủi ro">
                    <button
                      type="button"
                      className={`gl-anl-seg-btn ${riskFilter === 'ALL' ? 'is-active' : ''}`}
                      onClick={() => setRiskFilter('ALL')}
                    >
                      Tất cả ({students.length})
                    </button>
                    <button
                      type="button"
                      className={`gl-anl-seg-btn ${
                        riskFilter === 'AT_RISK' ? 'is-active is-danger' : ''
                      }`}
                      onClick={() => setRiskFilter('AT_RISK')}
                    >
                      Nguy cơ rớt ({atRiskCount})
                    </button>
                    <button
                      type="button"
                      className={`gl-anl-seg-btn ${
                        riskFilter === 'HIGH' ? 'is-active is-danger' : ''
                      }`}
                      onClick={() => setRiskFilter('HIGH')}
                    >
                      Cao ({highRiskCount})
                    </button>
                    <button
                      type="button"
                      className={`gl-anl-seg-btn ${
                        riskFilter === 'LOW' ? 'is-active is-green' : ''
                      }`}
                      onClick={() => setRiskFilter('LOW')}
                    >
                      An toàn ({safeCount})
                    </button>
                  </div>

                  <div className="gl-anl-search-wrap" style={{ minWidth: '205px' }}>
                    <span className="gl-anl-search-icon">
                      <Icons.Search />
                    </span>
                    <input
                      type="text"
                      className="gl-anl-search"
                      placeholder="Tìm mã hoặc tên HS..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                    {searchTerm && (
                      <button
                        type="button"
                        className="gl-anl-clear-btn"
                        aria-label="Xóa từ khóa tìm kiếm"
                        onClick={() => setSearchTerm('')}
                      >
                        <Icons.Close />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="gl-anl-toolbar">
                <div className="fw-semibold" style={{ fontSize: '13px', color: '#42607A' }}>
                  Hiển thị {filteredStudents.length}/{students.length} học sinh
                </div>
                {hasActiveFilter && (
                  <button
                    type="button"
                    className="gl-anl-btn-soft"
                    style={{ height: '28px', fontSize: '12px' }}
                    onClick={() => {
                      setRiskFilter('ALL');
                      setSearchTerm('');
                    }}
                  >
                    <Icons.Close />
                    Xóa bộ lọc
                  </button>
                )}
              </div>

              <div className="table-responsive">
                <table className="gl-anl-table">
                  <thead>
                    <tr>
                      <th className="ps-4" style={{ width: '108px' }}>Mã HS</th>
                      <th style={{ minWidth: '175px' }}>Họ và tên</th>
                      <th style={{ width: '115px' }}>Chuyên cần</th>
                      <th style={{ width: '155px' }}>Tương tác 12 tuần</th>
                      <th style={{ width: '118px' }}>Điểm GK / TB</th>
                      <th style={{ width: '155px' }}>Xác suất Rớt</th>
                      <th style={{ width: '150px' }}>Dự đoán</th>
                      <th className="pe-4" style={{ minWidth: '215px' }}>Yếu tố rủi ro chính</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.length === 0 ? (
                      <tr>
                        <td colSpan="8">
                          <div className="gl-anl-empty">
                            <div className="gl-anl-empty-icon">
                              <Icons.Users />
                            </div>
                            <div className="fw-semibold mb-1" style={{ color: '#1F354D' }}>
                              Không có học sinh nào phù hợp
                            </div>
                            <div style={{ fontSize: '13px' }}>
                              Thử thay đổi bộ lọc mức rủi ro hoặc từ khóa tìm kiếm.
                            </div>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredStudents.map((st) => {
                        const badge = RISK_BADGE_MAP[st.riskLevel] || RISK_BADGE_MAP.LOW;
                        const clicksArr = Array.isArray(st.weeklyClicks) ? st.weeklyClicks : [];
                        const maxClick = Math.max(...clicksArr, 1);
                        const failProb = clampPercent(st.failProbability ?? 0);

                        return (
                          <tr key={st.studentId}>
                            <td className="ps-4">
                              <span className="gl-anl-code-pill">{st.studentId}</span>
                            </td>
                            <td>
                              <div className="d-flex align-items-center gap-2">
                                <span className="gl-anl-avatar">
                                  {getNameInitial(st.studentName)}
                                </span>
                                <span className="fw-semibold">{st.studentName}</span>
                              </div>
                            </td>
                            <td className="gl-anl-num">
                              {st.attendanceRate !== null && st.attendanceRate !== undefined ? (
                                <div>
                                  <div className="fw-semibold">{st.attendanceRate}%</div>
                                  <div className="gl-anl-meta-sub">
                                    Vắng {st.absentCount}/{st.totalSchedules}
                                  </div>
                                </div>
                              ) : (
                                <span style={{ color: '#8BA4BA' }}>—</span>
                              )}
                            </td>
                            <td>
                              <div className="gl-anl-spark">
                                {clicksArr.map((c, idx) => (
                                  <div
                                    key={idx}
                                    className="gl-anl-spark-bar"
                                    title={`Tuần ${idx + 1}: ${c} lượt click`}
                                    style={{
                                      height: `${
                                        c > 0 ? Math.max(Math.round((c / maxClick) * 22), 4) : 3
                                      }px`,
                                      backgroundColor: c > 0 ? '#3577A8' : '#E0ECF7',
                                    }}
                                  />
                                ))}
                              </div>
                              <div className="gl-anl-meta-sub">
                                {st.totalClicks ?? 0} clicks ({st.activeWeeks ?? 0}/12 tuần)
                              </div>
                            </td>
                            <td className="gl-anl-num">
                              <div className="fw-semibold">
                                GK: {formatScore(st.midtermScore, st.midtermScore % 1 === 0 ? 0 : 1)}
                              </div>
                              <div className="gl-anl-meta-sub">
                                TB: {formatScore(st.averageScore, 2)}
                              </div>
                            </td>
                            <td>
                              <div className="d-flex align-items-center gap-2">
                                <div className="gl-anl-prob-track">
                                  <div
                                    className="gl-anl-prob-fill"
                                    style={{
                                      width: `${failProb}%`,
                                      backgroundColor: badge.barColor,
                                    }}
                                  />
                                </div>
                                <span
                                  className="fw-bold gl-anl-num"
                                  style={{
                                    fontSize: '13px',
                                    minWidth: '42px',
                                    textAlign: 'right',
                                    color: badge.color,
                                  }}
                                >
                                  {st.failProbability}%
                                </span>
                              </div>
                            </td>
                            <td>
                              <span
                                className="gl-anl-risk-badge"
                                style={{
                                  backgroundColor: badge.bg,
                                  color: badge.color,
                                  borderColor: badge.border,
                                }}
                              >
                                <span
                                  className="gl-anl-risk-dot"
                                  style={{ backgroundColor: badge.dot }}
                                />
                                {badge.label}
                              </span>
                            </td>
                            <td className="pe-4">
                              {st.reasons && st.reasons.length > 0 ? (
                                <div className="d-flex flex-wrap gap-1">
                                  {st.reasons.map((r, idx) => (
                                    <span
                                      key={idx}
                                      className="gl-anl-reason-chip"
                                      style={{
                                        backgroundColor: badge.chipBg,
                                        borderColor: badge.chipBorder,
                                        color: badge.chipColor,
                                      }}
                                    >
                                      {r}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <span
                                  className="d-inline-flex align-items-center gap-1"
                                  style={{ fontSize: '12.5px', color: '#1B6E4A', fontWeight: 500 }}
                                >
                                  <Icons.CheckCircle />
                                  Tiến độ học tập ổn định
                                </span>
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
  }

  return (
    <div className="gl-anl-root">
      <style>{SCOPED_STYLES}</style>
      {content}
    </div>
  );
};

export default TeacherAnalyticsView;