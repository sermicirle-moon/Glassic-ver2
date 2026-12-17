import React, { useState, useEffect } from 'react';
import axios from 'axios';

const parseInputScore = (raw) => {
  if (raw === '' || raw === null || raw === undefined) return null;
  const num = Number(raw);
  if (Number.isNaN(num) || num < 0 || num > 10) return null;
  return num;
};

const computeWeightedAverage = (record, weights) => {
  const m = parseInputScore(record.midtermScore);
  const f = parseInputScore(record.finalScore);
  if (m === null || f === null) return null;

  const att = parseInputScore(record.attendanceScore);
  const comp = parseInputScore(record.componentScore);

  const items = [];
  if (att !== null && weights.attendanceWeight > 0) {
    items.push({ score: att, weight: weights.attendanceWeight });
  }
  if (comp !== null && weights.componentWeight > 0) {
    items.push({ score: comp, weight: weights.componentWeight });
  }
  if (weights.midtermWeight > 0) {
    items.push({ score: m, weight: weights.midtermWeight });
  }
  if (weights.finalWeight > 0) {
    items.push({ score: f, weight: weights.finalWeight });
  }

  const totalWeight = items.reduce((sum, it) => sum + it.weight, 0);
  if (totalWeight <= 0) return null;

  const weighted = items.reduce((sum, it) => sum + it.score * it.weight, 0) / totalWeight;
  return Math.round(weighted * 100) / 100;
};

const getAcademicRank = (avg) => {
  if (avg === null || avg === undefined) {
    return {
      label: 'Chưa đủ điểm',
      bg: '#F1F5F9',
      color: '#516578',
      border: '#D7E2EC',
      dot: '#8296A8',
    };
  }
  if (avg >= 9.0) {
    return {
      label: 'Xuất sắc',
      bg: '#E4F7F0',
      color: '#126444',
      border: '#AEE2CC',
      dot: '#1A9866',
    };
  }
  if (avg >= 8.0) {
    return {
      label: 'Giỏi',
      bg: '#EAF8F1',
      color: '#1B6E4A',
      border: '#BCE5D0',
      dot: '#22A06B',
    };
  }
  if (avg >= 6.5) {
    return {
      label: 'Khá',
      bg: '#EAF4FC',
      color: '#256291',
      border: '#C2DFF4',
      dot: '#3577A8',
    };
  }
  if (avg >= 5.0) {
    return {
      label: 'Trung bình',
      bg: '#FEF6E8',
      color: '#9A5B13',
      border: '#F5DDB4',
      dot: '#D9822B',
    };
  }
  return {
    label: 'Yếu',
    bg: '#FDEEEF',
    color: '#9E2A2B',
    border: '#F5C7C9',
    dot: '#D14343',
  };
};

const getNameInitial = (fullName) => {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return parts[parts.length - 1].charAt(0).toUpperCase();
};

const SCOPED_STYLES = `
  .gl-grd-root {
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

  .gl-grd-card {
    background: #FFFFFF;
    border: 1px solid var(--gl-border);
    border-radius: 16px;
    box-shadow: 0 8px 26px rgba(53, 119, 168, 0.07);
    overflow: hidden;
  }

  .gl-grd-header {
    padding: 20px 24px;
    background: linear-gradient(135deg, #F5FAFF 0%, #FFFFFF 65%, #EFF7FD 100%);
    border-bottom: 1px solid var(--gl-border);
  }

  .gl-grd-title-icon {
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

  .gl-grd-title {
    font-size: 18px;
    font-weight: 700;
    color: var(--gl-text);
    letter-spacing: -0.01em;
    margin: 0;
  }

  .gl-grd-subtitle {
    font-size: 12.5px;
    color: var(--gl-muted);
    margin-top: 4px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  .gl-grd-weight-chip {
    display: inline-flex;
    align-items: center;
    padding: 2px 8px;
    border-radius: 6px;
    background: #EDF5FC;
    border: 1px solid #D3E5F5;
    color: #2B5E86;
    font-size: 12px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .gl-grd-locked-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 10px;
    border-radius: 999px;
    background: #FDEEEF;
    border: 1px solid #F5C7C9;
    color: #9E2A2B;
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
  }

  .gl-grd-stats {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
    padding: 16px 24px;
    background: #FFFFFF;
    border-bottom: 1px solid #E8F1F9;
  }

  @media (max-width: 991.98px) {
    .gl-grd-stats {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (max-width: 767.98px) {
    .gl-grd-header,
    .gl-grd-toolbar,
    .gl-grd-weight-panel,
    .gl-grd-footer {
      padding-left: 16px !important;
      padding-right: 16px !important;
    }
    .gl-grd-stats {
      padding: 14px 16px;
      grid-template-columns: 1fr;
    }
  }

  .gl-grd-stat-box {
    background: var(--gl-pastel-tint);
    border: 1px solid #E0EDF8;
    border-radius: 12px;
    padding: 12px 14px;
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .gl-grd-stat-icon {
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

  .gl-grd-stat-icon.is-green {
    background: #EAF8F1;
    border-color: #C2E8D4;
    color: #1B6E4A;
  }

  .gl-grd-stat-icon.is-sky {
    background: #EAF4FC;
    border-color: #C2DFF4;
    color: #256291;
  }

  .gl-grd-stat-label {
    font-size: 12px;
    color: var(--gl-muted);
    line-height: 1.25;
  }

  .gl-grd-stat-value {
    font-size: 18px;
    font-weight: 700;
    color: var(--gl-text);
    line-height: 1.25;
    font-variant-numeric: tabular-nums;
  }

  .gl-grd-progress {
    width: 100%;
    height: 4px;
    border-radius: 99px;
    background: #E4EFF8;
    overflow: hidden;
    margin-top: 6px;
  }

  .gl-grd-progress-bar {
    height: 100%;
    border-radius: 99px;
    background: linear-gradient(90deg, #7AB8E1 0%, #3577A8 100%);
    transition: width 0.25s ease;
  }

  .gl-grd-toolbar {
    padding: 14px 24px;
    background: var(--gl-pastel-soft);
    border-bottom: 1px solid var(--gl-border);
  }

  .gl-grd-select {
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

  .gl-grd-select:focus {
    border-color: var(--gl-accent);
    box-shadow: 0 0 0 3px rgba(106, 170, 214, 0.22);
  }

  .gl-grd-search-wrap {
    position: relative;
    width: 100%;
    max-width: 280px;
  }

  .gl-grd-search-icon {
    position: absolute;
    left: 11px;
    top: 50%;
    transform: translateY(-50%);
    color: #7D9AB4;
    pointer-events: none;
    display: inline-flex;
  }

  .gl-grd-search {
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

  .gl-grd-search::placeholder {
    color: #8BA4BA;
  }

  .gl-grd-search:focus {
    border-color: var(--gl-accent);
    box-shadow: 0 0 0 3px rgba(106, 170, 214, 0.22);
  }

  .gl-grd-clear-btn {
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

  .gl-grd-clear-btn:hover {
    background: var(--gl-pastel-bg);
    color: var(--gl-text);
  }

  .gl-grd-weight-panel {
    padding: 16px 24px;
    background: linear-gradient(180deg, #FAFDFE 0%, #F4F9FE 100%);
    border-bottom: 1px solid var(--gl-border);
  }

  .gl-grd-weight-header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 12px;
  }

  .gl-grd-sum-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 10px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    border: 1px solid transparent;
  }

  .gl-grd-sum-pill.is-valid {
    background: #EAF8F1;
    color: #1B6E4A;
    border-color: #BCE5D0;
  }

  .gl-grd-sum-pill.is-invalid {
    background: #FDEEEF;
    color: #9E2A2B;
    border-color: #F5C7C9;
  }

  .gl-grd-input {
    width: 100%;
    height: 34px;
    padding: 5px 10px;
    font-size: 13px;
    color: var(--gl-text);
    background: #FFFFFF;
    border: 1px solid #CEE0F0;
    border-radius: 8px;
    outline: none;
    transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
  }

  .gl-grd-input::placeholder {
    color: #9BB2C7;
  }

  .gl-grd-input:focus {
    border-color: var(--gl-accent);
    box-shadow: 0 0 0 3px rgba(106, 170, 214, 0.22);
  }

  .gl-grd-input:disabled {
    background: #F3F7FB;
    color: #6B8299;
    cursor: not-allowed;
  }

  .gl-grd-input.is-score {
    text-align: center;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    padding: 5px 6px;
  }

  .gl-grd-btn-primary {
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

  .gl-grd-btn-primary:hover:not(:disabled) {
    background: var(--gl-primary-hover);
    border-color: var(--gl-primary-hover);
  }

  .gl-grd-btn-primary:active:not(:disabled) {
    transform: translateY(1px);
  }

  .gl-grd-btn-primary:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .gl-grd-btn-primary.is-sm {
    height: 34px;
    padding: 0 14px;
    font-size: 13px;
    border-radius: 9px;
  }

  .gl-grd-btn-soft {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 32px;
    padding: 0 12px;
    border-radius: 9px;
    border: 1px solid #C2DDF2;
    background: #FFFFFF;
    color: #24608F;
    font-size: 12.5px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  }

  .gl-grd-btn-soft:hover:not(:disabled) {
    background: var(--gl-pastel-bg);
    border-color: #9CC7E7;
    color: #1B4E78;
  }

  .gl-grd-btn-soft.is-active {
    background: var(--gl-pastel-bg);
    border-color: var(--gl-accent);
    color: #1B4E78;
  }

  .gl-grd-btn-soft:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .gl-grd-btn-lock {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 32px;
    padding: 0 12px;
    border-radius: 9px;
    border: 1px solid #D7E2EC;
    background: #FFFFFF;
    color: #4D657D;
    font-size: 12.5px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  }

  .gl-grd-btn-lock:hover:not(:disabled) {
    background: #F1F6FB;
    border-color: #B9CDE0;
    color: var(--gl-text);
  }

  .gl-grd-btn-lock.is-locked {
    border-color: #F2BFC2;
    background: #FFF6F6;
    color: #A62C2E;
  }

  .gl-grd-btn-lock.is-locked:hover:not(:disabled) {
    background: #FDEEEF;
    border-color: #E79EA2;
  }

  .gl-grd-btn-lock:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .gl-grd-btn-ghost {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 34px;
    padding: 0 14px;
    border-radius: 9px;
    border: 1px solid var(--gl-border-strong);
    background: #FFFFFF;
    color: var(--gl-muted);
    font-size: 13px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 0.15s ease, color 0.15s ease;
  }

  .gl-grd-btn-ghost:hover {
    background: var(--gl-pastel-bg);
    color: var(--gl-text);
  }

  .gl-grd-code-pill {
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

  .gl-grd-avg-pill {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 52px;
    padding: 4px 8px;
    border-radius: 8px;
    background: var(--gl-pastel-bg);
    border: 1px solid #C6DFF4;
    color: #1E5682;
    font-size: 13.5px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .gl-grd-avg-pill.is-empty {
    background: #F4F7FA;
    border-color: #E2EAF2;
    color: #8BA4BA;
    font-weight: 600;
  }

  .gl-grd-rank {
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

  .gl-grd-rank-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .gl-grd-avatar {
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

  .gl-grd-att-meta {
    font-size: 11.5px;
    color: var(--gl-muted);
    margin-top: 2px;
    font-variant-numeric: tabular-nums;
  }

  .gl-grd-table {
    width: 100%;
    margin: 0;
    border-collapse: separate;
    border-spacing: 0;
    font-size: 13.5px;
  }

  .gl-grd-table thead th {
    background: #F3F8FD;
    color: #4D6A85;
    font-size: 11.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.03em;
    padding: 12px 10px;
    border-bottom: 1px solid var(--gl-border);
    white-space: nowrap;
    vertical-align: middle;
  }

  .gl-grd-th-sub {
    display: block;
    font-size: 10.5px;
    font-weight: 600;
    color: #3577A8;
    text-transform: none;
    letter-spacing: 0;
    margin-top: 1px;
    font-variant-numeric: tabular-nums;
  }

  .gl-grd-table tbody td {
    padding: 11px 10px;
    border-bottom: 1px solid #EDF3F9;
    vertical-align: middle;
    color: var(--gl-text);
  }

  .gl-grd-table tbody tr:last-child td {
    border-bottom: none;
  }

  .gl-grd-table tbody tr {
    transition: background-color 0.12s ease;
  }

  .gl-grd-table tbody tr:hover {
    background: var(--gl-pastel-soft);
  }

  .gl-grd-num {
    font-variant-numeric: tabular-nums;
  }

  .gl-grd-footer {
    padding: 16px 24px;
    background: var(--gl-pastel-soft);
    border-top: 1px solid var(--gl-border);
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
  }

  .gl-grd-footer-hint {
    font-size: 12.5px;
    color: var(--gl-muted);
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .gl-grd-alert {
    margin: 14px 24px 0;
    padding: 10px 14px;
    border-radius: 10px;
    font-size: 13px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .gl-grd-alert.is-error {
    background: #FDEEEF;
    border: 1px solid #F5C7C9;
    color: #9E2A2B;
  }

  .gl-grd-alert.is-success {
    background: #EAF8F1;
    border: 1px solid #BCE5D0;
    color: #1B6E4A;
  }

  .gl-grd-close-btn {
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

  .gl-grd-close-btn:hover {
    opacity: 1;
    background: rgba(0, 0, 0, 0.05);
  }

  .gl-grd-empty {
    padding: 44px 20px;
    text-align: center;
    color: var(--gl-muted);
  }

  .gl-grd-empty-icon {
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

  .gl-grd-spinner {
    width: 14px;
    height: 14px;
    border: 2px solid currentColor;
    border-right-color: transparent;
    border-radius: 50%;
    display: inline-block;
    animation: gl-grd-spin 0.65s linear infinite;
  }

  @keyframes gl-grd-spin {
    to { transform: rotate(360deg); }
  }

  .gl-grd-skeleton {
    height: 14px;
    border-radius: 6px;
    background: linear-gradient(90deg, #EDF4FB 25%, #E0EDF8 50%, #EDF4FB 75%);
    background-size: 200% 100%;
    animation: gl-grd-shimmer 1.3s ease-in-out infinite;
  }

  @keyframes gl-grd-shimmer {
    0% { background-position: 200% 0; }
    100% { background-position: -200% 0; }
  }
`;

const Icons = {
  Award: ({ size = 20 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="8" r="6" />
      <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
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
  CheckSquare: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="9 11 12 14 22 4" />
      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
    </svg>
  ),
  TrendingUp: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
      <polyline points="17 6 23 6 23 12" />
    </svg>
  ),
  CheckCircle: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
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
  Sliders: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="4" y1="21" x2="4" y2="14" />
      <line x1="4" y1="10" x2="4" y2="3" />
      <line x1="12" y1="21" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12" y2="3" />
      <line x1="20" y1="21" x2="20" y2="16" />
      <line x1="20" y1="12" x2="20" y2="3" />
      <line x1="1" y1="14" x2="7" y2="14" />
      <line x1="9" y1="8" x2="15" y2="8" />
      <line x1="17" y1="16" x2="23" y2="16" />
    </svg>
  ),
  Download: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  ),
  Lock: ({ size = 14 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  ),
  Unlock: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 9.9-1" />
    </svg>
  ),
  Check: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  ),
  Alert: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  ),
  Info: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  ),
};

const TeacherGradesView = () => {
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [loadingClasses, setLoadingClasses] = useState(true);

  const [classInfo, setClassInfo] = useState(null);
  const [records, setRecords] = useState([]);
  const [loadingGrades, setLoadingGrades] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Cấu hình trọng số (%)
  const [showWeightEditor, setShowWeightEditor] = useState(false);
  const [weightPct, setWeightPct] = useState({
    attendance: 10,
    component: 20,
    midterm: 30,
    final: 40,
  });
  const [savingWeights, setSavingWeights] = useState(false);

  const [saving, setSaving] = useState(false);
  const [locking, setLocking] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // 1. Tải danh sách lớp giảng viên phụ trách
  useEffect(() => {
    const fetchClasses = async () => {
      try {
        const { data } = await axios.get('/api/users/teachers/me/classes');
        setClasses(data || []);
        if (data && data.length > 0) {
          setSelectedClassId(data[0].classId);
        }
      } catch (err) {
        setError('Không thể tải danh sách lớp phụ trách.');
      } finally {
        setLoadingClasses(false);
      }
    };

    fetchClasses();
  }, []);

  // 2. Tải bảng điểm khi đổi lớp được chọn
  const fetchClassGrades = async (targetId) => {
    if (!targetId) return;
    setLoadingGrades(true);
    setShowWeightEditor(false);
    setError('');
    setSuccessMessage('');
    try {
      const { data } = await axios.get(
        `/api/users/teachers/me/classes/${encodeURIComponent(targetId)}/grades`
      );
      setClassInfo(data.classInfo);
      if (data.classInfo) {
        setWeightPct({
          attendance: Math.round((data.classInfo.attendanceWeight ?? 0.1) * 100),
          component: Math.round((data.classInfo.componentWeight ?? 0.2) * 100),
          midterm: Math.round((data.classInfo.midtermWeight ?? 0.3) * 100),
          final: Math.round((data.classInfo.finalWeight ?? 0.4) * 100),
        });
      }
      setRecords(
        (data.students || []).map((st) => ({
          ...st,
          attendanceScore: st.attendanceScore !== null ? String(st.attendanceScore) : '',
          componentScore: st.componentScore !== null ? String(st.componentScore) : '',
          midtermScore: st.midtermScore !== null ? String(st.midtermScore) : '',
          finalScore: st.finalScore !== null ? String(st.finalScore) : '',
          comment: st.comment || '',
        }))
      );
    } catch (err) {
      setError('Không thể tải bảng điểm của lớp này.');
    } finally {
      setLoadingGrades(false);
    }
  };

  useEffect(() => {
    fetchClassGrades(selectedClassId);
  }, [selectedClassId]);

  const handleFieldChange = (studentId, field, value) => {
    setSuccessMessage('');
    setError('');
    setRecords((prev) =>
      prev.map((item) =>
        item.studentId === studentId ? { ...item, [field]: value } : item
      )
    );
  };

  const handleSaveWeights = async () => {
    const sum =
      Number(weightPct.attendance) +
      Number(weightPct.component) +
      Number(weightPct.midterm) +
      Number(weightPct.final);

    if (sum !== 100) {
      setError(`Tổng 4 trọng số phải bằng 100% (hiện tại là ${sum}%).`);
      return;
    }

    setSavingWeights(true);
    setError('');
    setSuccessMessage('');
    try {
      const { data } = await axios.patch(
        `/api/users/teachers/me/classes/${encodeURIComponent(selectedClassId)}/weights`,
        {
          attendanceWeight: Number(weightPct.attendance) / 100,
          componentWeight: Number(weightPct.component) / 100,
          midtermWeight: Number(weightPct.midterm) / 100,
          finalWeight: Number(weightPct.final) / 100,
        }
      );
      setClassInfo((prev) => ({
        ...prev,
        ...data.weights,
      }));
      setShowWeightEditor(false);
      setSuccessMessage('Đã cập nhật cấu hình trọng số điểm. Nhấn "Lưu bảng điểm" để tính lại điểm tổng kết.');
    } catch (err) {
      setError(err.response?.data?.errors?.[0]?.message || 'Không thể cập nhật trọng số.');
    } finally {
      setSavingWeights(false);
    }
  };

  const handleSaveGrades = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccessMessage('');

    try {
      const payload = {
        records: records.map((r) => ({
          studentId: r.studentId,
          attendanceScore: r.attendanceScore === '' ? null : Number(r.attendanceScore),
          componentScore: r.componentScore === '' ? null : Number(r.componentScore),
          midtermScore: r.midtermScore === '' ? null : Number(r.midtermScore),
          finalScore: r.finalScore === '' ? null : Number(r.finalScore),
          comment: r.comment,
        })),
      };

      await axios.post(
        `/api/users/teachers/me/classes/${encodeURIComponent(selectedClassId)}/grades`,
        payload
      );
      setSuccessMessage('Đã lưu bảng điểm và nhận xét học tập thành công.');
    } catch (err) {
      const apiErrors = err.response?.data?.errors;
      if (Array.isArray(apiErrors) && apiErrors.length > 0) {
        setError(apiErrors.map((item) => item.message).join('. '));
      } else {
        setError('Lỗi khi lưu bảng điểm. Vui lòng kiểm tra lại giá trị điểm (0 – 10).');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleLock = async () => {
    const nextLocked = !classInfo?.isGradeLocked;
    setLocking(true);
    setError('');
    setSuccessMessage('');
    try {
      const { data } = await axios.patch(
        `/api/users/teachers/me/classes/${encodeURIComponent(selectedClassId)}/grades/lock`,
        { isGradeLocked: nextLocked }
      );
      setClassInfo((prev) => ({ ...prev, isGradeLocked: data.isGradeLocked }));
      if (data.isGradeLocked) {
        setShowWeightEditor(false);
      }
      setSuccessMessage(data.message);
    } catch (err) {
      setError('Không thể thay đổi trạng thái khóa sổ điểm.');
    } finally {
      setLocking(false);
    }
  };

  const handleExportCsv = () => {
    const weights = {
      attendanceWeight: classInfo?.attendanceWeight ?? 0.1,
      componentWeight: classInfo?.componentWeight ?? 0.2,
      midtermWeight: classInfo?.midtermWeight ?? 0.3,
      finalWeight: classInfo?.finalWeight ?? 0.4,
    };

    const headers = [
      'STT',
      'Ma HS',
      'Ho va ten',
      'Ty le chuyen can (%)',
      'Diem chuyen can',
      'Diem thanh phan',
      'Diem giua ky',
      'Diem cuoi ky',
      'Diem trung binh',
      'Xep loai',
      'Nhan xet',
    ];

    const rows = records.map((st, idx) => {
      const avg = computeWeightedAverage(st, weights);
      const rank = getAcademicRank(avg);
      return [
        idx + 1,
        st.studentId,
        `"${String(st.studentName || '').replace(/"/g, '""')}"`,
        st.attendanceRate !== null && st.attendanceRate !== undefined ? st.attendanceRate : '',
        st.attendanceScore,
        st.componentScore,
        st.midtermScore,
        st.finalScore,
        avg !== null ? avg.toFixed(2) : '',
        `"${rank.label}"`,
        `"${String(st.comment || '').replace(/"/g, '""')}"`,
      ].join(',');
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `BangDiem_${selectedClassId}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  let content;

  if (loadingClasses) {
    content = (
      <div className="gl-grd-card">
        <div className="gl-grd-header">
          <div className="d-flex align-items-center gap-3">
            <div className="gl-grd-title-icon">
              <Icons.Award />
            </div>
            <div>
              <div className="gl-grd-skeleton mb-2" style={{ width: '210px', height: '18px' }} />
              <div className="gl-grd-skeleton" style={{ width: '280px', height: '12px' }} />
            </div>
          </div>
        </div>
        <div className="p-4 d-flex flex-column gap-3">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="gl-grd-skeleton"
              style={{ width: '100%', height: '38px', borderRadius: '10px' }}
            />
          ))}
        </div>
      </div>
    );
  } else if (classes.length === 0) {
    content = (
      <div className="gl-grd-card">
        <div className="gl-grd-header">
          <div className="d-flex align-items-center gap-3">
            <div className="gl-grd-title-icon">
              <Icons.Award />
            </div>
            <div>
              <h5 className="gl-grd-title">Quản lý kết quả học tập</h5>
              <div className="gl-grd-subtitle">
                Theo dõi điểm số, trọng số và xếp loại học lực theo từng lớp
              </div>
            </div>
          </div>
        </div>
        <div className="gl-grd-empty">
          <div className="gl-grd-empty-icon">
            <Icons.Award size={22} />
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
    const activeWeights = {
      attendanceWeight: classInfo?.attendanceWeight ?? 0.1,
      componentWeight: classInfo?.componentWeight ?? 0.2,
      midtermWeight: classInfo?.midtermWeight ?? 0.3,
      finalWeight: classInfo?.finalWeight ?? 0.4,
    };

    const attPctLabel = Math.round(activeWeights.attendanceWeight * 100);
    const compPctLabel = Math.round(activeWeights.componentWeight * 100);
    const midPctLabel = Math.round(activeWeights.midtermWeight * 100);
    const finalPctLabel = Math.round(activeWeights.finalWeight * 100);

    const isLocked = Boolean(classInfo?.isGradeLocked);

    const filteredRecords = records.filter((item) => {
      const keyword = searchTerm.toLowerCase().trim();
      if (!keyword) return true;
      return (
        String(item.studentId || '').toLowerCase().includes(keyword) ||
        String(item.studentName || '').toLowerCase().includes(keyword)
      );
    });

    const validAverages = records
      .map((r) => computeWeightedAverage(r, activeWeights))
      .filter((v) => v !== null);

    const classMean =
      validAverages.length > 0
        ? (validAverages.reduce((sum, val) => sum + val, 0) / validAverages.length).toFixed(2)
        : '—';

    const passedCount = validAverages.filter((v) => v >= 5.0).length;
    const completionPct =
      records.length > 0 ? Math.round((validAverages.length / records.length) * 100) : 0;

    const draftWeightSum =
      Number(weightPct.attendance) +
      Number(weightPct.component) +
      Number(weightPct.midterm) +
      Number(weightPct.final);
    const isWeightSumValid = draftWeightSum === 100;

    content = (
      <div className="gl-grd-card">
        {/* Thanh tiêu đề & Chọn lớp */}
        <div className="gl-grd-header d-flex flex-column flex-xl-row justify-content-between align-items-xl-center gap-3">
          <div className="d-flex align-items-start gap-3">
            <div className="gl-grd-title-icon">
              <Icons.Award />
            </div>
            <div>
              <div className="d-flex flex-wrap align-items-center gap-2">
                <h5 className="gl-grd-title">Quản lý kết quả học tập</h5>
                {isLocked && (
                  <span className="gl-grd-locked-pill">
                    <Icons.Lock size={12} />
                    Đã chốt sổ điểm
                  </span>
                )}
              </div>
              <div className="gl-grd-subtitle">
                <span>Trọng số hiện tại:</span>
                <span className="gl-grd-weight-chip">Chuyên cần {attPctLabel}%</span>
                <span className="gl-grd-weight-chip">Thành phần {compPctLabel}%</span>
                <span className="gl-grd-weight-chip">Giữa kỳ {midPctLabel}%</span>
                <span className="gl-grd-weight-chip">Cuối kỳ {finalPctLabel}%</span>
              </div>
            </div>
          </div>

          <div className="d-flex flex-column flex-sm-row gap-2">
            <select
              className="form-select gl-grd-select"
              style={{ minWidth: '235px' }}
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
            >
              {classes.map((cls) => (
                <option key={cls.classId} value={cls.classId}>
                  Lớp {cls.className} ({cls.classId})
                </option>
              ))}
            </select>

            <div className="gl-grd-search-wrap" style={{ minWidth: '215px' }}>
              <span className="gl-grd-search-icon">
                <Icons.Search />
              </span>
              <input
                type="text"
                className="gl-grd-search"
                placeholder="Tìm mã hoặc tên học sinh..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              {searchTerm && (
                <button
                  type="button"
                  className="gl-grd-clear-btn"
                  aria-label="Xóa từ khóa tìm kiếm"
                  onClick={() => setSearchTerm('')}
                >
                  <Icons.Close />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 4 thẻ thống kê tổng hợp */}
        <div className="gl-grd-stats">
          <div className="gl-grd-stat-box">
            <div className="gl-grd-stat-icon">
              <Icons.Users />
            </div>
            <div className="min-w-0">
              <div className="gl-grd-stat-label">Sĩ số lớp</div>
              <div className="gl-grd-stat-value">{records.length}</div>
            </div>
          </div>

          <div className="gl-grd-stat-box">
            <div className="gl-grd-stat-icon is-sky">
              <Icons.CheckSquare />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="gl-grd-stat-label">Hoàn thành điểm</div>
              <div className="gl-grd-stat-value">
                {validAverages.length}/{records.length}
              </div>
              <div className="gl-grd-progress">
                <div
                  className="gl-grd-progress-bar"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="gl-grd-stat-box">
            <div className="gl-grd-stat-icon">
              <Icons.TrendingUp />
            </div>
            <div className="min-w-0">
              <div className="gl-grd-stat-label">Điểm TB lớp</div>
              <div className="gl-grd-stat-value">{classMean}</div>
            </div>
          </div>

          <div className="gl-grd-stat-box">
            <div className="gl-grd-stat-icon is-green">
              <Icons.CheckCircle />
            </div>
            <div className="min-w-0">
              <div className="gl-grd-stat-label">Đạt (≥ 5.0)</div>
              <div className="gl-grd-stat-value" style={{ color: '#1B6E4A' }}>
                {passedCount}
              </div>
            </div>
          </div>
        </div>

        {/* Thanh công cụ */}
        <div className="gl-grd-toolbar d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div className="d-flex flex-wrap align-items-center gap-2" style={{ fontSize: '13px', color: '#42607A' }}>
            <span className="fw-semibold">
              Bảng điểm lớp {classInfo?.className || selectedClassId}
            </span>
            <span className="gl-grd-code-pill">
              {filteredRecords.length}
              {searchTerm.trim() ? `/${records.length}` : ''} học sinh
            </span>
          </div>

          <div className="d-flex flex-wrap gap-2">
            {!isLocked && (
              <button
                type="button"
                className={`gl-grd-btn-soft ${showWeightEditor ? 'is-active' : ''}`}
                onClick={() => setShowWeightEditor((prev) => !prev)}
              >
                <Icons.Sliders />
                Cấu hình trọng số
              </button>
            )}
            <button
              type="button"
              className="gl-grd-btn-soft"
              onClick={handleExportCsv}
              disabled={records.length === 0}
            >
              <Icons.Download />
              Xuất Excel (CSV)
            </button>
            <button
              type="button"
              className={`gl-grd-btn-lock ${isLocked ? 'is-locked' : ''}`}
              onClick={handleToggleLock}
              disabled={locking}
            >
              {locking ? (
                <span className="gl-grd-spinner" />
              ) : isLocked ? (
                <Icons.Unlock />
              ) : (
                <Icons.Lock />
              )}
              {locking
                ? 'Đang xử lý...'
                : isLocked
                ? 'Mở khóa sổ điểm'
                : 'Chốt sổ điểm'}
            </button>
          </div>
        </div>

        {/* Khung chỉnh trọng số điểm */}
        {showWeightEditor && !isLocked && (
          <div className="gl-grd-weight-panel">
            <div className="gl-grd-weight-header">
              <div className="fw-semibold" style={{ fontSize: '13.5px', color: '#1F354D' }}>
                Thiết lập tỷ trọng điểm (%)
              </div>
              <span className={`gl-grd-sum-pill ${isWeightSumValid ? 'is-valid' : 'is-invalid'}`}>
                {isWeightSumValid ? <Icons.Check /> : <Icons.Alert />}
                Tổng: {draftWeightSum}%
              </span>
            </div>

            <div className="row g-2 align-items-end" style={{ fontSize: '12.5px' }}>
              <div className="col-6 col-md-2">
                <label className="form-label mb-1 fw-medium" style={{ color: '#4E6B86' }}>
                  Chuyên cần (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  className="gl-grd-input is-score"
                  value={weightPct.attendance}
                  onChange={(e) => setWeightPct({ ...weightPct, attendance: e.target.value })}
                />
              </div>
              <div className="col-6 col-md-2">
                <label className="form-label mb-1 fw-medium" style={{ color: '#4E6B86' }}>
                  Thành phần (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  className="gl-grd-input is-score"
                  value={weightPct.component}
                  onChange={(e) => setWeightPct({ ...weightPct, component: e.target.value })}
                />
              </div>
              <div className="col-6 col-md-2">
                <label className="form-label mb-1 fw-medium" style={{ color: '#4E6B86' }}>
                  Giữa kỳ (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  className="gl-grd-input is-score"
                  value={weightPct.midterm}
                  onChange={(e) => setWeightPct({ ...weightPct, midterm: e.target.value })}
                />
              </div>
              <div className="col-6 col-md-2">
                <label className="form-label mb-1 fw-medium" style={{ color: '#4E6B86' }}>
                  Cuối kỳ (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  className="gl-grd-input is-score"
                  value={weightPct.final}
                  onChange={(e) => setWeightPct({ ...weightPct, final: e.target.value })}
                />
              </div>
              <div className="col-12 col-md-4 d-flex gap-2">
                <button
                  type="button"
                  className="gl-grd-btn-primary is-sm"
                  onClick={handleSaveWeights}
                  disabled={savingWeights}
                >
                  {savingWeights ? <span className="gl-grd-spinner" /> : <Icons.Check />}
                  {savingWeights ? 'Đang lưu...' : 'Áp dụng trọng số'}
                </button>
                <button
                  type="button"
                  className="gl-grd-btn-ghost"
                  onClick={() => setShowWeightEditor(false)}
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="gl-grd-alert is-error" role="alert">
            <div className="d-flex align-items-center gap-2">
              <Icons.Alert />
              <span>{error}</span>
            </div>
            <button
              type="button"
              className="gl-grd-close-btn"
              aria-label="Đóng thông báo lỗi"
              onClick={() => setError('')}
            >
              <Icons.Close />
            </button>
          </div>
        )}

        {successMessage && (
          <div className="gl-grd-alert is-success" role="status">
            <div className="d-flex align-items-center gap-2">
              <Icons.CheckCircle />
              <span>{successMessage}</span>
            </div>
            <button
              type="button"
              className="gl-grd-close-btn"
              aria-label="Đóng thông báo"
              onClick={() => setSuccessMessage('')}
            >
              <Icons.Close />
            </button>
          </div>
        )}

        {loadingGrades ? (
          <div className="p-4 d-flex flex-column gap-3">
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="gl-grd-skeleton"
                style={{ width: '100%', height: '38px', borderRadius: '10px' }}
              />
            ))}
          </div>
        ) : (
          <form onSubmit={handleSaveGrades}>
            <div className="table-responsive mt-2">
              <table className="gl-grd-table">
                <thead>
                  <tr>
                    <th className="ps-4 text-center" style={{ width: '54px' }}>STT</th>
                    <th style={{ width: '112px' }}>Mã HS</th>
                    <th style={{ minWidth: '185px' }}>Họ và tên</th>
                    <th className="text-center" style={{ width: '112px' }}>
                      Chuyên cần
                      <span className="gl-grd-th-sub">({attPctLabel}%)</span>
                    </th>
                    <th className="text-center" style={{ width: '112px' }}>
                      Thành phần
                      <span className="gl-grd-th-sub">({compPctLabel}%)</span>
                    </th>
                    <th className="text-center" style={{ width: '108px' }}>
                      Giữa kỳ
                      <span className="gl-grd-th-sub">({midPctLabel}%)</span>
                    </th>
                    <th className="text-center" style={{ width: '108px' }}>
                      Cuối kỳ
                      <span className="gl-grd-th-sub">({finalPctLabel}%)</span>
                    </th>
                    <th className="text-center" style={{ width: '88px' }}>Điểm TB</th>
                    <th style={{ width: '128px' }}>Xếp loại</th>
                    <th className="pe-4" style={{ minWidth: '195px' }}>Nhận xét</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRecords.length === 0 ? (
                    <tr>
                      <td colSpan="10">
                        <div className="gl-grd-empty">
                          <div className="gl-grd-empty-icon">
                            <Icons.Users />
                          </div>
                          <div className="fw-semibold mb-1" style={{ color: '#1F354D' }}>
                            {searchTerm.trim()
                              ? 'Không tìm thấy học sinh phù hợp'
                              : 'Không có học sinh nào trong lớp này'}
                          </div>
                          <div style={{ fontSize: '13px' }}>
                            {searchTerm.trim()
                              ? `Không có kết quả nào khớp với "${searchTerm}".`
                              : 'Danh sách điểm sẽ hiển thị khi lớp có học sinh.'}
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredRecords.map((student, index) => {
                      const avg = computeWeightedAverage(student, activeWeights);
                      const rank = getAcademicRank(avg);

                      return (
                        <tr key={student.studentId}>
                          <td className="ps-4 text-center gl-grd-num" style={{ color: '#7D9AB4' }}>
                            {index + 1}
                          </td>
                          <td>
                            <span className="gl-grd-code-pill">{student.studentId}</span>
                          </td>
                          <td>
                            <div className="d-flex align-items-center gap-2">
                              <span className="gl-grd-avatar">
                                {getNameInitial(student.studentName)}
                              </span>
                              <div className="min-w-0">
                                <div className="fw-semibold" style={{ lineHeight: 1.25 }}>
                                  {student.studentName}
                                </div>
                                {student.attendanceRate !== null &&
                                  student.attendanceRate !== undefined && (
                                    <div className="gl-grd-att-meta">
                                      Điểm danh: {student.attendanceRate}% ({student.presentCount}/
                                      {student.totalSchedules})
                                    </div>
                                  )}
                              </div>
                            </div>
                          </td>
                          <td>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              max="10"
                              disabled={isLocked}
                              className="gl-grd-input is-score"
                              placeholder="Tự động"
                              value={student.attendanceScore}
                              onChange={(e) =>
                                handleFieldChange(student.studentId, 'attendanceScore', e.target.value)
                              }
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              max="10"
                              disabled={isLocked}
                              className="gl-grd-input is-score"
                              placeholder="0 – 10"
                              value={student.componentScore}
                              onChange={(e) =>
                                handleFieldChange(student.studentId, 'componentScore', e.target.value)
                              }
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              max="10"
                              disabled={isLocked}
                              className="gl-grd-input is-score"
                              placeholder="0 – 10"
                              value={student.midtermScore}
                              onChange={(e) =>
                                handleFieldChange(student.studentId, 'midtermScore', e.target.value)
                              }
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              max="10"
                              disabled={isLocked}
                              className="gl-grd-input is-score"
                              placeholder="0 – 10"
                              value={student.finalScore}
                              onChange={(e) =>
                                handleFieldChange(student.studentId, 'finalScore', e.target.value)
                              }
                            />
                          </td>
                          <td className="text-center">
                            <span className={`gl-grd-avg-pill ${avg === null ? 'is-empty' : ''}`}>
                              {avg !== null ? avg.toFixed(2) : '—'}
                            </span>
                          </td>
                          <td>
                            <span
                              className="gl-grd-rank"
                              style={{
                                backgroundColor: rank.bg,
                                color: rank.color,
                                borderColor: rank.border,
                              }}
                            >
                              <span
                                className="gl-grd-rank-dot"
                                style={{ backgroundColor: rank.dot }}
                              />
                              {rank.label}
                            </span>
                          </td>
                          <td className="pe-4">
                            <input
                              type="text"
                              disabled={isLocked}
                              className="gl-grd-input"
                              placeholder="Nhập nhận xét..."
                              value={student.comment}
                              onChange={(e) =>
                                handleFieldChange(student.studentId, 'comment', e.target.value)
                              }
                            />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {records.length > 0 && !isLocked && (
              <div className="gl-grd-footer">
                <div className="gl-grd-footer-hint">
                  <Icons.Info />
                  Điểm trung bình và xếp loại tự động cập nhật khi có đủ điểm Giữa kỳ và Cuối kỳ.
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="gl-grd-btn-primary"
                >
                  {saving ? <span className="gl-grd-spinner" /> : <Icons.Check />}
                  {saving ? 'Đang lưu bảng điểm...' : 'Lưu bảng điểm'}
                </button>
              </div>
            )}
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="gl-grd-root">
      <style>{SCOPED_STYLES}</style>
      {content}
    </div>
  );
};

export default TeacherGradesView;