import React, { useState, useEffect } from 'react';
import axios from 'axios';

const CATEGORY_META = {
  ANNOUNCEMENT: {
    label: 'Thông báo',
    bg: '#EAF4FC',
    color: '#256291',
    border: '#C2DFF4',
    dot: '#3577A8',
  },
  MATERIAL: {
    label: 'Tài liệu học tập',
    bg: '#EAF8F1',
    color: '#1B6E4A',
    border: '#BCE5D0',
    dot: '#22A06B',
  },
  ASSIGNMENT: {
    label: 'Bài tập',
    bg: '#FEF6E8',
    color: '#9A5B13',
    border: '#F5DDB4',
    dot: '#D9822B',
  },
};

const getSafeHref = (rawUrl) => {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;
  if (/^(https?:\/\/|\/)/i.test(trimmed)) return trimmed;
  return null;
};

const SCOPED_STYLES = `
  .gl-pst-root {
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

  .gl-pst-card {
    background: #FFFFFF;
    border: 1px solid var(--gl-border);
    border-radius: 16px;
    box-shadow: 0 8px 26px rgba(53, 119, 168, 0.07);
    overflow: hidden;
  }

  .gl-pst-header {
    padding: 20px 24px;
    background: linear-gradient(135deg, #F5FAFF 0%, #FFFFFF 65%, #EFF7FD 100%);
    border-bottom: 1px solid var(--gl-border);
  }

  .gl-pst-title-icon {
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

  .gl-pst-title {
    font-size: 18px;
    font-weight: 700;
    color: var(--gl-text);
    letter-spacing: -0.01em;
    margin: 0;
  }

  .gl-pst-subtitle {
    font-size: 13px;
    color: var(--gl-muted);
    margin-top: 2px;
  }

  .gl-pst-stats {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
    padding: 16px 24px;
    background: #FFFFFF;
    border-bottom: 1px solid #E8F1F9;
  }

  @media (max-width: 991.98px) {
    .gl-pst-stats {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (max-width: 575.98px) {
    .gl-pst-stats {
      grid-template-columns: 1fr;
    }
  }

  @media (max-width: 767.98px) {
    .gl-pst-header,
    .gl-pst-toolbar,
    .gl-pst-form-body,
    .gl-pst-footer {
      padding-left: 16px !important;
      padding-right: 16px !important;
    }
    .gl-pst-stats {
      padding: 14px 16px;
    }
    .gl-pst-post-body {
      padding: 16px !important;
    }
  }

  .gl-pst-stat-box {
    background: var(--gl-pastel-tint);
    border: 1px solid #E0EDF8;
    border-radius: 12px;
    padding: 12px 14px;
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .gl-pst-stat-icon {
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

  .gl-pst-stat-icon.is-sky {
    background: #EAF4FC;
    border-color: #C2DFF4;
    color: #256291;
  }

  .gl-pst-stat-icon.is-green {
    background: #EAF8F1;
    border-color: #C2E8D4;
    color: #1B6E4A;
  }

  .gl-pst-stat-icon.is-amber {
    background: #FEF6E8;
    border-color: #F5DDB4;
    color: #A46212;
  }

  .gl-pst-stat-label {
    font-size: 12px;
    color: var(--gl-muted);
    line-height: 1.25;
  }

  .gl-pst-stat-value-row {
    display: flex;
    align-items: baseline;
    gap: 7px;
    flex-wrap: wrap;
  }

  .gl-pst-stat-value {
    font-size: 18px;
    font-weight: 700;
    color: var(--gl-text);
    line-height: 1.25;
    font-variant-numeric: tabular-nums;
  }

  .gl-pst-stat-note {
    font-size: 11.5px;
    font-weight: 600;
    color: var(--gl-primary);
    font-variant-numeric: tabular-nums;
  }

  .gl-pst-toolbar {
    padding: 14px 24px;
    background: var(--gl-pastel-soft);
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .gl-pst-filters {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  @media (min-width: 768px) {
    .gl-pst-filters {
      flex-direction: row;
      align-items: center;
    }
  }

  .gl-pst-select {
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

  .gl-pst-select:focus {
    border-color: var(--gl-accent);
    box-shadow: 0 0 0 3px rgba(106, 170, 214, 0.22);
  }

  .gl-pst-select.is-filter {
    width: 100%;
  }

  @media (min-width: 768px) {
    .gl-pst-select.is-filter-class {
      width: 235px;
      flex-shrink: 0;
    }
    .gl-pst-select.is-filter-cat {
      width: 190px;
      flex-shrink: 0;
    }
  }

  .gl-pst-select.is-form {
    width: 100%;
    height: 40px;
  }

  .gl-pst-search-wrap {
    position: relative;
    flex: 1;
    min-width: 0;
  }

  .gl-pst-search-icon {
    position: absolute;
    left: 11px;
    top: 50%;
    transform: translateY(-50%);
    color: #7D9AB4;
    pointer-events: none;
    display: inline-flex;
  }

  .gl-pst-search {
    width: 100%;
    height: 36px;
    padding: 6px 32px 6px 34px;
    font-size: 13.5px;
    color: var(--gl-text);
    background: #FFFFFF;
    border: 1px solid var(--gl-border-strong);
    border-radius: 10px;
    outline: none;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }

  .gl-pst-search::placeholder {
    color: #8BA4BA;
  }

  .gl-pst-search:focus {
    border-color: var(--gl-accent);
    box-shadow: 0 0 0 3px rgba(106, 170, 214, 0.22);
  }

  .gl-pst-clear-btn {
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

  .gl-pst-clear-btn:hover {
    background: var(--gl-pastel-bg);
    color: var(--gl-text);
  }

  .gl-pst-toolbar-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: 12.5px;
    color: #4D6A85;
  }

  .gl-pst-input,
  .gl-pst-textarea {
    width: 100%;
    font-size: 13.5px;
    color: var(--gl-text);
    background: #FFFFFF;
    border: 1px solid var(--gl-border-strong);
    border-radius: 10px;
    outline: none;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }

  .gl-pst-input {
    height: 40px;
    padding: 8px 12px;
  }

  .gl-pst-input.has-icon {
    padding-left: 36px;
  }

  .gl-pst-textarea {
    padding: 10px 12px;
    line-height: 1.6;
    resize: vertical;
    min-height: 148px;
  }

  .gl-pst-input::placeholder,
  .gl-pst-textarea::placeholder {
    color: #8BA4BA;
  }

  .gl-pst-input:focus,
  .gl-pst-textarea:focus {
    border-color: var(--gl-accent);
    box-shadow: 0 0 0 3px rgba(106, 170, 214, 0.22);
  }

  .gl-pst-input-icon-wrap {
    position: relative;
  }

  .gl-pst-input-icon {
    position: absolute;
    left: 12px;
    top: 50%;
    transform: translateY(-50%);
    color: #7D9AB4;
    pointer-events: none;
    display: inline-flex;
  }

  .gl-pst-label {
    display: block;
    font-size: 13px;
    font-weight: 600;
    color: #314E68;
    margin-bottom: 6px;
  }

  .gl-pst-pin-option {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px 14px;
    border-radius: 11px;
    background: var(--gl-pastel-tint);
    border: 1px solid var(--gl-border);
    cursor: pointer;
    transition: background-color 0.15s ease, border-color 0.15s ease;
    user-select: none;
  }

  .gl-pst-pin-option:hover {
    background: var(--gl-pastel-bg);
    border-color: #BDD9F0;
  }

  .gl-pst-pin-option.is-checked {
    background: var(--gl-pastel-bg);
    border-color: #8FC0E4;
  }

  .gl-pst-pin-checkbox {
    width: 17px;
    height: 17px;
    accent-color: var(--gl-primary);
    cursor: pointer;
    flex-shrink: 0;
    margin: 0;
  }

  .gl-pst-btn-primary {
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

  .gl-pst-btn-primary:hover:not(:disabled) {
    background: var(--gl-primary-hover);
    border-color: var(--gl-primary-hover);
  }

  .gl-pst-btn-primary:active:not(:disabled) {
    transform: translateY(1px);
  }

  .gl-pst-btn-primary:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .gl-pst-btn-soft {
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

  .gl-pst-btn-soft:hover:not(:disabled) {
    background: var(--gl-pastel-bg);
    border-color: #9CC7E7;
    color: #1B4E78;
  }

  .gl-pst-btn-ghost {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 36px;
    padding: 0 16px;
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

  .gl-pst-btn-ghost:hover:not(:disabled) {
    background: var(--gl-pastel-bg);
    color: var(--gl-text);
  }

  .gl-pst-btn-ghost:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .gl-pst-btn-back {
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

  .gl-pst-btn-back:hover:not(:disabled) {
    background: var(--gl-pastel-bg);
  }

  .gl-pst-btn-back:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .gl-pst-btn-action {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    height: 30px;
    padding: 0 10px;
    border-radius: 8px;
    border: 1px solid #D7E4F0;
    background: #FFFFFF;
    color: #4D6A85;
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  }

  .gl-pst-btn-action:hover:not(:disabled) {
    background: var(--gl-pastel-soft);
    border-color: #B9D3E9;
    color: var(--gl-text);
  }

  .gl-pst-btn-action.is-pinned {
    background: var(--gl-pastel-bg);
    border-color: #A8CDE9;
    color: #1E5682;
  }

  .gl-pst-btn-action.is-edit {
    border-color: #C5DFF4;
    background: #F6FAFE;
    color: #256291;
  }

  .gl-pst-btn-action.is-edit:hover:not(:disabled) {
    background: var(--gl-pastel-bg);
    border-color: #9CC7E7;
    color: #1B4E78;
  }

  .gl-pst-btn-action.is-danger {
    border-color: #F2C9CC;
    background: #FFF8F8;
    color: #B03538;
  }

  .gl-pst-btn-action.is-danger:hover:not(:disabled) {
    background: #FDEEEF;
    border-color: #E79EA2;
    color: #932224;
  }

  .gl-pst-btn-action:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .gl-pst-post-list {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .gl-pst-post-card {
    position: relative;
    background: #FFFFFF;
    border: 1px solid var(--gl-border);
    border-radius: 15px;
    box-shadow: 0 5px 18px rgba(53, 119, 168, 0.05);
    overflow: hidden;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }

  .gl-pst-post-card:hover {
    border-color: #BDD8EE;
    box-shadow: 0 8px 24px rgba(53, 119, 168, 0.08);
  }

  .gl-pst-post-card.is-pinned {
    border-color: #9CC7E7;
    background: linear-gradient(180deg, #F5FAFF 0%, #FFFFFF 48px);
  }

  .gl-pst-post-card.is-pinned::before {
    content: '';
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 4px;
    background: var(--gl-primary);
  }

  .gl-pst-post-body {
    padding: 20px 22px;
  }

  .gl-pst-post-card.is-pinned .gl-pst-post-body {
    padding-left: 25px;
  }

  .gl-pst-badge-pin {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 3px 9px;
    border-radius: 999px;
    background: var(--gl-primary);
    color: #FFFFFF;
    font-size: 11.5px;
    font-weight: 600;
    white-space: nowrap;
  }

  .gl-pst-badge-cat {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 3px 10px;
    border-radius: 999px;
    border: 1px solid transparent;
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
  }

  .gl-pst-cat-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .gl-pst-class-pill {
    display: inline-flex;
    align-items: center;
    padding: 3px 9px;
    border-radius: 7px;
    background: #F1F6FB;
    border: 1px solid #D8E6F2;
    color: #3E5D79;
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
  }

  .gl-pst-time {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 12px;
    color: var(--gl-muted);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .gl-pst-post-title {
    font-size: 16px;
    font-weight: 700;
    color: var(--gl-text);
    line-height: 1.4;
    margin: 10px 0 8px;
    word-break: break-word;
  }

  .gl-pst-post-content {
    font-size: 14px;
    color: #2C4660;
    line-height: 1.68;
    white-space: pre-line;
    word-break: break-word;
  }

  .gl-pst-attachment {
    margin-top: 14px;
    padding: 10px 13px;
    border-radius: 10px;
    background: var(--gl-pastel-tint);
    border: 1px solid #DCEAF6;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    font-size: 13px;
  }

  .gl-pst-attachment-label {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: #4D6A85;
    font-weight: 600;
    white-space: nowrap;
  }

  .gl-pst-attachment-link {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: var(--gl-primary);
    font-weight: 600;
    text-decoration: none;
    word-break: break-all;
    transition: color 0.15s ease;
  }

  .gl-pst-attachment-link:hover {
    color: var(--gl-primary-hover);
    text-decoration: underline;
  }

  .gl-pst-form-body {
    padding: 22px 24px;
  }

  .gl-pst-footer {
    padding: 16px 24px;
    background: var(--gl-pastel-soft);
    border-top: 1px solid var(--gl-border);
    display: flex;
    justify-content: flex-end;
    gap: 10px;
  }

  .gl-pst-alert {
    padding: 11px 14px;
    border-radius: 11px;
    font-size: 13px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .gl-pst-alert.is-in-card {
    margin: 16px 24px 0;
  }

  .gl-pst-alert.is-error {
    background: #FDEEEF;
    border: 1px solid #F5C7C9;
    color: #9E2A2B;
  }

  .gl-pst-alert.is-success {
    background: #EAF8F1;
    border: 1px solid #BCE5D0;
    color: #1B6E4A;
  }

  .gl-pst-close-btn {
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

  .gl-pst-close-btn:hover {
    opacity: 1;
    background: rgba(0, 0, 0, 0.05);
  }

  .gl-pst-empty {
    padding: 46px 20px;
    text-align: center;
    color: var(--gl-muted);
  }

  .gl-pst-empty-icon {
    width: 50px;
    height: 50px;
    border-radius: 14px;
    background: var(--gl-pastel-bg);
    color: var(--gl-accent);
    border: 1px solid var(--gl-border);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 12px;
  }

  .gl-pst-spinner {
    width: 13px;
    height: 13px;
    border: 2px solid currentColor;
    border-right-color: transparent;
    border-radius: 50%;
    display: inline-block;
    animation: gl-pst-spin 0.65s linear infinite;
  }

  @keyframes gl-pst-spin {
    to { transform: rotate(360deg); }
  }

  .gl-pst-skeleton {
    height: 14px;
    border-radius: 6px;
    background: linear-gradient(90deg, #EDF4FB 25%, #E0EDF8 50%, #EDF4FB 75%);
    background-size: 200% 100%;
    animation: gl-pst-shimmer 1.3s ease-in-out infinite;
  }

  @keyframes gl-pst-shimmer {
    0% { background-position: 200% 0; }
    100% { background-position: -200% 0; }
  }
`;

const Icons = {
  FileText: ({ size = 20 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
    </svg>
  ),
  Layers: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="12 2 2 7 12 12 22 7 12 2" />
      <polyline points="2 17 12 22 22 17" />
      <polyline points="2 12 12 17 22 12" />
    </svg>
  ),
  Megaphone: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m3 11 18-5v12L3 13v-2z" />
      <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
    </svg>
  ),
  BookOpen: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
    </svg>
  ),
  ClipboardList: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <line x1="9" y1="12" x2="15" y2="12" />
      <line x1="9" y1="16" x2="13" y2="16" />
    </svg>
  ),
  Pin: ({ size = 13 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 17v5" />
      <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
    </svg>
  ),
  Plus: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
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
  ArrowLeft: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="12 19 5 12 12 5" />
    </svg>
  ),
  Edit: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  ),
  Trash: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  ),
  Paperclip: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
    </svg>
  ),
  ExternalLink: () => (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  ),
  Link: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  ),
  Clock: () => (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  ),
  Check: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  ),
  CheckCircle: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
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

const TeacherPostsView = () => {
  const [classes, setClasses] = useState([]);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Bộ lọc danh sách
  const [classFilter, setClassFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Trạng thái thao tác từng bài
  const [pinningPostId, setPinningPostId] = useState(null);
  const [deletingPostId, setDeletingPostId] = useState(null);

  // Trạng thái biểu mẫu Tạo / Sửa bài đăng
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingPostId, setEditingPostId] = useState(null);
  const [classId, setClassId] = useState('');
  const [category, setCategory] = useState('ANNOUNCEMENT');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const fetchInitialData = async () => {
    setLoading(true);
    setError('');
    try {
      const [classesRes, postsRes] = await Promise.all([
        axios.get('/api/users/teachers/me/classes'),
        axios.get('/api/users/teachers/me/posts'),
      ]);
      const classList = classesRes.data || [];
      setClasses(classList);
      setPosts(postsRes.data || []);
      if (classList.length > 0) {
        setClassId((prev) => prev || classList[0].classId);
      }
    } catch (err) {
      setError('Không thể tải dữ liệu bài đăng và danh sách lớp.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInitialData();
  }, []);

  const resetForm = () => {
    setEditingPostId(null);
    setClassId(classes.length > 0 ? classes[0].classId : '');
    setCategory('ANNOUNCEMENT');
    setTitle('');
    setContent('');
    setAttachmentUrl('');
    setIsPinned(false);
    setError('');
    setIsFormOpen(false);
  };

  const handleOpenCreateForm = () => {
    setEditingPostId(null);
    setClassId(classFilter !== 'ALL' ? classFilter : classes[0]?.classId || '');
    setCategory('ANNOUNCEMENT');
    setTitle('');
    setContent('');
    setAttachmentUrl('');
    setIsPinned(false);
    setError('');
    setSuccessMessage('');
    setIsFormOpen(true);
  };

  const handleOpenEditForm = (post) => {
    setEditingPostId(post.id);
    setClassId(post.classId);
    setCategory(post.category || 'ANNOUNCEMENT');
    setTitle(post.title || '');
    setContent(post.content || '');
    setAttachmentUrl(post.attachmentUrl || '');
    setIsPinned(Boolean(post.isPinned));
    setError('');
    setSuccessMessage('');
    setIsFormOpen(true);
  };

  const sortPosts = (list) => {
    return [...list].sort((a, b) => {
      if (Boolean(a.isPinned) !== Boolean(b.isPinned)) {
        return a.isPinned ? -1 : 1;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setSuccessMessage('');

    try {
      const payload = {
        classId,
        category,
        title,
        content,
        attachmentUrl,
        isPinned,
      };

      if (editingPostId) {
        const { data } = await axios.put(
          `/api/users/teachers/me/posts/${editingPostId}`,
          payload
        );
        setPosts((prev) =>
          sortPosts(prev.map((item) => (item.id === editingPostId ? data : item)))
        );
        setSuccessMessage('Cập nhật bài đăng thành công.');
      } else {
        const { data } = await axios.post('/api/users/teachers/me/posts', payload);
        setPosts((prev) => sortPosts([data, ...prev]));
        setSuccessMessage('Đã đăng bài viết mới thành công.');
      }

      resetForm();
    } catch (err) {
      const apiErrors = err.response?.data?.errors;
      if (Array.isArray(apiErrors) && apiErrors.length > 0) {
        setError(apiErrors.map((item) => item.message).join('. '));
      } else {
        setError('Không thể lưu bài đăng. Vui lòng kiểm tra lại thông tin.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePin = async (post) => {
    setPinningPostId(post.id);
    setError('');
    setSuccessMessage('');
    try {
      const { data } = await axios.put(`/api/users/teachers/me/posts/${post.id}`, {
        isPinned: !post.isPinned,
      });
      setPosts((prev) =>
        sortPosts(prev.map((item) => (item.id === post.id ? data : item)))
      );
      setSuccessMessage(!post.isPinned ? 'Đã ghim bài đăng lên đầu.' : 'Đã bỏ ghim bài đăng.');
    } catch (err) {
      setError('Không thể thay đổi trạng thái ghim bài đăng.');
    } finally {
      setPinningPostId(null);
    }
  };

  const handleDeletePost = async (postId) => {
    const confirmed = window.confirm('Bạn có chắc chắn muốn xóa bài đăng này không?');
    if (!confirmed) return;

    setDeletingPostId(postId);
    setError('');
    setSuccessMessage('');
    try {
      await axios.delete(`/api/users/teachers/me/posts/${postId}`);
      setPosts((prev) => prev.filter((item) => item.id !== postId));
      setSuccessMessage('Đã xóa bài đăng.');
    } catch (err) {
      setError('Không thể xóa bài đăng này.');
    } finally {
      setDeletingPostId(null);
    }
  };

  const formatDateTime = (isoString) => {
    if (!isoString) return '—';
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '—';
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes} · ${day}/${month}/${year}`;
  };

  const getClassLabel = (post) => {
    const className =
      post.class?.className ||
      classes.find((c) => c.classId === post.classId)?.className;
    if (className) {
      return `Lớp ${className} (${post.classId})`;
    }
    return `Lớp ${post.classId}`;
  };

  let body;

  if (loading) {
    body = (
      <div className="gl-pst-card">
        <div className="gl-pst-header">
          <div className="d-flex align-items-center gap-3">
            <div className="gl-pst-title-icon">
              <Icons.FileText />
            </div>
            <div>
              <div className="gl-pst-skeleton mb-2" style={{ width: '210px', height: '18px' }} />
              <div className="gl-pst-skeleton" style={{ width: '300px', height: '12px' }} />
            </div>
          </div>
        </div>
        <div className="p-4 d-flex flex-column gap-3">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="gl-pst-skeleton"
              style={{ width: '100%', height: '84px', borderRadius: '12px' }}
            />
          ))}
        </div>
      </div>
    );
  } else if (isFormOpen) {
    // CHẾ ĐỘ 2: BIỂU MẪU SOẠN / CHỈNH SỬA BÀI ĐĂNG
    body = (
      <div className="gl-pst-card">
        <div className="gl-pst-header">
          <button
            type="button"
            disabled={submitting}
            onClick={resetForm}
            className="gl-pst-btn-back"
          >
            <Icons.ArrowLeft />
            Quay lại danh sách bài đăng
          </button>

          <div className="d-flex align-items-center gap-3">
            <div className="gl-pst-title-icon">
              {editingPostId ? <Icons.Edit /> : <Icons.FileText />}
            </div>
            <div>
              <h5 className="gl-pst-title">
                {editingPostId ? 'Chỉnh sửa bài đăng' : 'Soạn bài đăng mới'}
              </h5>
              <div className="gl-pst-subtitle">
                Điền đầy đủ thông tin thông báo, tài liệu hoặc bài tập gửi tới học sinh
              </div>
            </div>
          </div>
        </div>

        {error && (
          <div className="gl-pst-alert is-error is-in-card" role="alert">
            <div className="d-flex align-items-center gap-2">
              <Icons.Alert />
              <span>{error}</span>
            </div>
            <button
              type="button"
              className="gl-pst-close-btn"
              aria-label="Đóng thông báo lỗi"
              onClick={() => setError('')}
            >
              <Icons.Close />
            </button>
          </div>
        )}

        <form onSubmit={handleFormSubmit}>
          <div className="gl-pst-form-body">
            <div className="row g-3">
              <div className="col-12 col-md-6">
                <label htmlFor="postClassSelect" className="gl-pst-label">
                  Lớp nhận bài đăng <span style={{ color: '#C64545' }}>*</span>
                </label>
                <select
                  id="postClassSelect"
                  className="form-select gl-pst-select is-form"
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  required
                >
                  {classes.map((cls) => (
                    <option key={cls.classId} value={cls.classId}>
                      Lớp {cls.className} ({cls.classId})
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-12 col-md-6">
                <label htmlFor="postCategorySelect" className="gl-pst-label">
                  Phân loại bài đăng
                </label>
                <select
                  id="postCategorySelect"
                  className="form-select gl-pst-select is-form"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="ANNOUNCEMENT">Thông báo</option>
                  <option value="MATERIAL">Tài liệu học tập</option>
                  <option value="ASSIGNMENT">Bài tập</option>
                </select>
              </div>

              <div className="col-12">
                <label htmlFor="postTitleInput" className="gl-pst-label">
                  Tiêu đề bài đăng <span style={{ color: '#C64545' }}>*</span>
                </label>
                <input
                  id="postTitleInput"
                  type="text"
                  className="gl-pst-input"
                  placeholder="Ví dụ: Đề cương ôn tập kiểm tra giữa kỳ..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="col-12">
                <label htmlFor="postContentInput" className="gl-pst-label">
                  Nội dung chi tiết <span style={{ color: '#C64545' }}>*</span>
                </label>
                <textarea
                  id="postContentInput"
                  className="gl-pst-textarea"
                  rows="6"
                  placeholder="Nhập nội dung thông báo, hướng dẫn bài tập hoặc ghi chú tài liệu..."
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  required
                />
              </div>

              <div className="col-12">
                <label htmlFor="postAttachmentInput" className="gl-pst-label">
                  Liên kết tài liệu đính kèm (Tùy chọn)
                </label>
                <div className="gl-pst-input-icon-wrap">
                  <span className="gl-pst-input-icon">
                    <Icons.Link />
                  </span>
                  <input
                    id="postAttachmentInput"
                    type="url"
                    className="gl-pst-input has-icon"
                    placeholder="https://drive.google.com/..."
                    value={attachmentUrl}
                    onChange={(e) => setAttachmentUrl(e.target.value)}
                  />
                </div>
              </div>

              <div className="col-12">
                <label
                  htmlFor="pinPostCheck"
                  className={`gl-pst-pin-option ${isPinned ? 'is-checked' : ''}`}
                >
                  <input
                    id="pinPostCheck"
                    type="checkbox"
                    className="gl-pst-pin-checkbox"
                    checked={isPinned}
                    onChange={(e) => setIsPinned(e.target.checked)}
                  />
                  <span
                    className="d-inline-flex align-items-center justify-content-center"
                    style={{ color: isPinned ? '#3577A8' : '#7D9AB4' }}
                  >
                    <Icons.Pin size={15} />
                  </span>
                  <span style={{ fontSize: '13.5px', fontWeight: 500, color: '#28455F' }}>
                    Ghim bài đăng này lên đầu danh sách lớp
                  </span>
                </label>
              </div>
            </div>
          </div>

          <div className="gl-pst-footer">
            <button
              type="button"
              disabled={submitting}
              onClick={resetForm}
              className="gl-pst-btn-ghost"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="gl-pst-btn-primary"
            >
              {submitting ? <span className="gl-pst-spinner" /> : <Icons.Check />}
              {submitting
                ? 'Đang lưu...'
                : editingPostId
                ? 'Cập nhật bài đăng'
                : 'Đăng bài'}
            </button>
          </div>
        </form>
      </div>
    );
  } else {
    // CHẾ ĐỘ 1: DANH SÁCH BÀI ĐĂNG
    const pinnedTotal = posts.filter((p) => Boolean(p.isPinned)).length;
    const announcementTotal = posts.filter((p) => (p.category || 'ANNOUNCEMENT') === 'ANNOUNCEMENT').length;
    const materialTotal = posts.filter((p) => p.category === 'MATERIAL').length;
    const assignmentTotal = posts.filter((p) => p.category === 'ASSIGNMENT').length;

    const filteredPosts = posts.filter((post) => {
      const matchClass = classFilter === 'ALL' || post.classId === classFilter;
      const matchCategory = categoryFilter === 'ALL' || post.category === categoryFilter;
      const keyword = searchTerm.toLowerCase().trim();
      const matchKeyword =
        !keyword ||
        String(post.title || '').toLowerCase().includes(keyword) ||
        String(post.content || '').toLowerCase().includes(keyword);
      return matchClass && matchCategory && matchKeyword;
    });

    const hasActiveFilter =
      classFilter !== 'ALL' || categoryFilter !== 'ALL' || searchTerm.trim() !== '';

    body = (
      <div className="d-flex flex-column gap-3">
        <div className="gl-pst-card">
          <div className="gl-pst-header d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-3">
            <div className="d-flex align-items-center gap-3">
              <div className="gl-pst-title-icon">
                <Icons.FileText />
              </div>
              <div>
                <h5 className="gl-pst-title">Quản lý bài đăng lớp học</h5>
                <div className="gl-pst-subtitle">
                  Đăng thông báo, tài liệu học tập và bài tập gửi tới học sinh từng lớp
                </div>
              </div>
            </div>

            {classes.length > 0 && (
              <button
                type="button"
                onClick={handleOpenCreateForm}
                className="gl-pst-btn-primary align-self-start align-self-sm-center"
              >
                <Icons.Plus />
                Tạo bài đăng mới
              </button>
            )}
          </div>

          <div className="gl-pst-stats">
            <div className="gl-pst-stat-box">
              <div className="gl-pst-stat-icon">
                <Icons.Layers />
              </div>
              <div className="min-w-0">
                <div className="gl-pst-stat-label">Tổng bài đăng</div>
                <div className="gl-pst-stat-value-row">
                  <span className="gl-pst-stat-value">{posts.length}</span>
                  {pinnedTotal > 0 && (
                    <span className="gl-pst-stat-note">{pinnedTotal} đã ghim</span>
                  )}
                </div>
              </div>
            </div>

            <div className="gl-pst-stat-box">
              <div className="gl-pst-stat-icon is-sky">
                <Icons.Megaphone />
              </div>
              <div className="min-w-0">
                <div className="gl-pst-stat-label">Thông báo</div>
                <div className="gl-pst-stat-value">{announcementTotal}</div>
              </div>
            </div>

            <div className="gl-pst-stat-box">
              <div className="gl-pst-stat-icon is-green">
                <Icons.BookOpen />
              </div>
              <div className="min-w-0">
                <div className="gl-pst-stat-label">Tài liệu học tập</div>
                <div className="gl-pst-stat-value">{materialTotal}</div>
              </div>
            </div>

            <div className="gl-pst-stat-box">
              <div className="gl-pst-stat-icon is-amber">
                <Icons.ClipboardList />
              </div>
              <div className="min-w-0">
                <div className="gl-pst-stat-label">Bài tập</div>
                <div className="gl-pst-stat-value">{assignmentTotal}</div>
              </div>
            </div>
          </div>

          <div className="gl-pst-toolbar">
            <div className="gl-pst-filters">
              <select
                className="form-select gl-pst-select is-filter is-filter-class"
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
              >
                <option value="ALL">Tất cả các lớp ({posts.length})</option>
                {classes.map((cls) => (
                  <option key={cls.classId} value={cls.classId}>
                    Lớp {cls.className} ({cls.classId})
                  </option>
                ))}
              </select>

              <select
                className="form-select gl-pst-select is-filter is-filter-cat"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="ALL">Tất cả phân loại</option>
                <option value="ANNOUNCEMENT">Thông báo</option>
                <option value="MATERIAL">Tài liệu học tập</option>
                <option value="ASSIGNMENT">Bài tập</option>
              </select>

              <div className="gl-pst-search-wrap">
                <span className="gl-pst-search-icon">
                  <Icons.Search />
                </span>
                <input
                  type="text"
                  className="gl-pst-search"
                  placeholder="Tìm theo tiêu đề hoặc nội dung bài đăng..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                {searchTerm && (
                  <button
                    type="button"
                    className="gl-pst-clear-btn"
                    aria-label="Xóa từ khóa tìm kiếm"
                    onClick={() => setSearchTerm('')}
                  >
                    <Icons.Close />
                  </button>
                )}
              </div>
            </div>

            <div className="gl-pst-toolbar-meta">
              <span className="fw-semibold">
                Hiển thị {filteredPosts.length}/{posts.length} bài đăng
              </span>

              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setClassFilter('ALL');
                    setCategoryFilter('ALL');
                    setSearchTerm('');
                  }}
                  className="gl-pst-btn-soft"
                  style={{ height: '28px', fontSize: '12px' }}
                >
                  <Icons.Close />
                  Xóa bộ lọc
                </button>
              )}
            </div>
          </div>
        </div>

        {error && (
          <div className="gl-pst-alert is-error" role="alert">
            <div className="d-flex align-items-center gap-2">
              <Icons.Alert />
              <span>{error}</span>
            </div>
            <button
              type="button"
              className="gl-pst-close-btn"
              aria-label="Đóng thông báo lỗi"
              onClick={() => setError('')}
            >
              <Icons.Close />
            </button>
          </div>
        )}

        {successMessage && (
          <div className="gl-pst-alert is-success" role="status">
            <div className="d-flex align-items-center gap-2">
              <Icons.CheckCircle />
              <span>{successMessage}</span>
            </div>
            <button
              type="button"
              className="gl-pst-close-btn"
              aria-label="Đóng thông báo"
              onClick={() => setSuccessMessage('')}
            >
              <Icons.Close />
            </button>
          </div>
        )}

        {classes.length === 0 ? (
          <div className="gl-pst-card">
            <div className="gl-pst-empty">
              <div className="gl-pst-empty-icon">
                <Icons.FileText size={22} />
              </div>
              <div className="fw-semibold mb-1" style={{ color: '#1F354D' }}>
                Chưa có lớp học được phân công
              </div>
              <div style={{ fontSize: '13px' }}>
                Bạn chưa được phân công phụ trách lớp học nào nên chưa thể tạo bài đăng.
              </div>
            </div>
          </div>
        ) : filteredPosts.length === 0 ? (
          <div className="gl-pst-card">
            <div className="gl-pst-empty">
              <div className="gl-pst-empty-icon">
                <Icons.FileText size={22} />
              </div>
              <div className="fw-semibold mb-1" style={{ color: '#1F354D' }}>
                Chưa có bài đăng nào phù hợp
              </div>
              <div className="mb-3" style={{ fontSize: '13px' }}>
                {hasActiveFilter
                  ? 'Thử thay đổi bộ lọc lớp học, phân loại hoặc từ khóa tìm kiếm.'
                  : 'Bắt đầu chia sẻ thông báo, tài liệu hoặc bài tập tới học sinh của bạn.'}
              </div>
              <button
                type="button"
                onClick={handleOpenCreateForm}
                className="gl-pst-btn-soft"
                style={{ height: '34px', padding: '0 14px', fontSize: '13px' }}
              >
                <Icons.Plus />
                Tạo bài đăng đầu tiên
              </button>
            </div>
          </div>
        ) : (
          <div className="gl-pst-post-list">
            {filteredPosts.map((post) => {
              const catMeta = CATEGORY_META[post.category] || CATEGORY_META.ANNOUNCEMENT;
              const isPinBusy = pinningPostId === post.id;
              const isDeleteBusy = deletingPostId === post.id;
              const isRowBusy = isPinBusy || isDeleteBusy;
              const safeUrl = getSafeHref(post.attachmentUrl);

              return (
                <article
                  key={post.id}
                  className={`gl-pst-post-card ${post.isPinned ? 'is-pinned' : ''}`}
                >
                  <div className="gl-pst-post-body">
                    <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-start gap-2">
                      <div className="d-flex flex-wrap align-items-center gap-2">
                        {post.isPinned && (
                          <span className="gl-pst-badge-pin">
                            <Icons.Pin size={11} />
                            Đã ghim
                          </span>
                        )}

                        <span
                          className="gl-pst-badge-cat"
                          style={{
                            backgroundColor: catMeta.bg,
                            color: catMeta.color,
                            borderColor: catMeta.border,
                          }}
                        >
                          <span
                            className="gl-pst-cat-dot"
                            style={{ backgroundColor: catMeta.dot }}
                          />
                          {catMeta.label}
                        </span>

                        <span className="gl-pst-class-pill">
                          {getClassLabel(post)}
                        </span>

                        <span className="gl-pst-time">
                          <Icons.Clock />
                          {formatDateTime(post.createdAt)}
                        </span>
                      </div>

                      <div className="d-flex flex-wrap gap-1 flex-shrink-0">
                        <button
                          type="button"
                          disabled={isRowBusy}
                          onClick={() => handleTogglePin(post)}
                          className={`gl-pst-btn-action ${post.isPinned ? 'is-pinned' : ''}`}
                        >
                          {isPinBusy ? (
                            <span className="gl-pst-spinner" />
                          ) : (
                            <Icons.Pin size={12} />
                          )}
                          {post.isPinned ? 'Bỏ ghim' : 'Ghim'}
                        </button>

                        <button
                          type="button"
                          disabled={isRowBusy}
                          onClick={() => handleOpenEditForm(post)}
                          className="gl-pst-btn-action is-edit"
                        >
                          <Icons.Edit />
                          Sửa
                        </button>

                        <button
                          type="button"
                          disabled={isRowBusy}
                          onClick={() => handleDeletePost(post.id)}
                          className="gl-pst-btn-action is-danger"
                        >
                          {isDeleteBusy ? (
                            <span className="gl-pst-spinner" />
                          ) : (
                            <Icons.Trash />
                          )}
                          Xóa
                        </button>
                      </div>
                    </div>

                    <h6 className="gl-pst-post-title">{post.title}</h6>

                    <div className="gl-pst-post-content">{post.content}</div>

                    {post.attachmentUrl && (
                      <div className="gl-pst-attachment">
                        <span className="gl-pst-attachment-label">
                          <Icons.Paperclip />
                          Tài liệu đính kèm:
                        </span>
                        {safeUrl ? (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="gl-pst-attachment-link"
                          >
                            <span>{post.attachmentUrl}</span>
                            <Icons.ExternalLink />
                          </a>
                        ) : (
                          <span style={{ color: '#4D6A85', wordBreak: 'break-all' }}>
                            {post.attachmentUrl}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="gl-pst-root">
      <style>{SCOPED_STYLES}</style>
      {body}
    </div>
  );
};

export default TeacherPostsView;