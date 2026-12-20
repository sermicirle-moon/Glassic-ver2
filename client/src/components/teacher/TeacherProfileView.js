import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import useRequest from '../../hooks/use-request';

const getNameInitial = (fullName) => {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'G';
  return parts[parts.length - 1].charAt(0).toUpperCase();
};

const formatDisplayDate = (rawDate) => {
  if (!rawDate) return null;
  const isoPart = String(rawDate).slice(0, 10);
  const parts = isoPart.split('-');
  if (parts.length !== 3) return rawDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

const SCOPED_STYLES = `
  .gl-prf-root {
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

  .gl-prf-card {
    background: #FFFFFF;
    border: 1px solid var(--gl-border);
    border-radius: 16px;
    box-shadow: 0 8px 26px rgba(53, 119, 168, 0.07);
    overflow: hidden;
  }

  .gl-prf-header {
    padding: 20px 24px;
    background: linear-gradient(135deg, #F5FAFF 0%, #FFFFFF 65%, #EFF7FD 100%);
    border-bottom: 1px solid var(--gl-border);
  }

  .gl-prf-title-icon {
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

  .gl-prf-title {
    font-size: 18px;
    font-weight: 700;
    color: var(--gl-text);
    letter-spacing: -0.01em;
    margin: 0;
  }

  .gl-prf-subtitle {
    font-size: 13px;
    color: var(--gl-muted);
    margin-top: 2px;
  }

  .gl-prf-body {
    padding: 22px 24px;
  }

  .gl-prf-footer {
    padding: 16px 24px;
    background: var(--gl-pastel-soft);
    border-top: 1px solid var(--gl-border);
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 10px;
  }

  .gl-prf-btn-primary {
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

  .gl-prf-btn-primary:hover:not(:disabled) {
    background: var(--gl-primary-hover);
    border-color: var(--gl-primary-hover);
  }

  .gl-prf-btn-primary:active:not(:disabled) {
    transform: translateY(1px);
  }

  .gl-prf-btn-primary:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .gl-prf-btn-soft {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 36px;
    padding: 0 15px;
    border-radius: 10px;
    border: 1px solid #C2DDF2;
    background: #FFFFFF;
    color: #24608F;
    font-size: 13.5px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  }

  .gl-prf-btn-soft:hover:not(:disabled) {
    background: var(--gl-pastel-bg);
    border-color: #9CC7E7;
    color: #1B4E78;
  }

  .gl-prf-btn-soft:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .gl-prf-btn-ghost {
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

  .gl-prf-btn-ghost:hover:not(:disabled) {
    background: var(--gl-pastel-bg);
    color: var(--gl-text);
  }

  .gl-prf-btn-ghost:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .gl-prf-btn-back {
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

  .gl-prf-btn-back:hover:not(:disabled) {
    background: var(--gl-pastel-bg);
  }

  .gl-prf-btn-back:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .gl-prf-hero {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 16px;
    padding: 18px 20px;
    border-radius: 14px;
    background: linear-gradient(135deg, #F1F8FE 0%, #F9FCFF 60%, #ECF5FC 100%);
    border: 1px solid #D4E6F6;
    margin-bottom: 22px;
  }

  .gl-prf-avatar {
    width: 58px;
    height: 58px;
    border-radius: 50%;
    background: linear-gradient(135deg, #DDEEFB 0%, #CBE4F7 100%);
    color: #1E5682;
    border: 2px solid #FFFFFF;
    box-shadow: 0 4px 12px rgba(53, 119, 168, 0.16);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 22px;
    font-weight: 700;
    flex-shrink: 0;
  }

  .gl-prf-hero-name {
    font-size: 17px;
    font-weight: 700;
    color: var(--gl-text);
    line-height: 1.3;
  }

  .gl-prf-hero-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-top: 6px;
  }

  .gl-prf-role-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 10px;
    border-radius: 999px;
    background: var(--gl-pastel-bg);
    border: 1px solid #BFDDF3;
    color: #1E5682;
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
  }

  .gl-prf-code-pill {
    display: inline-flex;
    align-items: center;
    padding: 3px 9px;
    border-radius: 7px;
    background: #FFFFFF;
    border: 1px solid #CEE2F3;
    color: #26608E;
    font-size: 12px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .gl-prf-hero-username {
    font-size: 12.5px;
    color: var(--gl-muted);
    font-weight: 500;
  }

  .gl-prf-section-head {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 11.5px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #426585;
    padding-bottom: 10px;
    margin-bottom: 14px;
    border-bottom: 1px solid #E5F0F9;
  }

  .gl-prf-field-card {
    background: var(--gl-pastel-tint);
    border: 1px solid #E1EEF8;
    border-radius: 12px;
    padding: 13px 15px;
    height: 100%;
    transition: border-color 0.15s ease, background-color 0.15s ease;
  }

  .gl-prf-field-card:hover {
    border-color: #C9E0F3;
    background: #F4F9FE;
  }

  .gl-prf-field-label {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    font-weight: 600;
    color: var(--gl-muted);
    margin-bottom: 5px;
  }

  .gl-prf-field-label-icon {
    color: #6B94B8;
    display: inline-flex;
    align-items: center;
    flex-shrink: 0;
  }

  .gl-prf-field-value {
    font-size: 14px;
    font-weight: 600;
    color: var(--gl-text);
    line-height: 1.45;
    word-break: break-word;
  }

  .gl-prf-field-empty {
    font-size: 13.5px;
    color: #8BA4BA;
    font-style: italic;
    font-weight: 400;
  }

  .gl-prf-label {
    display: block;
    font-size: 13px;
    font-weight: 600;
    color: #314E68;
    margin-bottom: 6px;
  }

  .gl-prf-label.is-muted {
    color: #617B94;
  }

  .gl-prf-input-wrap {
    position: relative;
  }

  .gl-prf-input-icon {
    position: absolute;
    left: 12px;
    top: 50%;
    transform: translateY(-50%);
    color: #7D9AB4;
    pointer-events: none;
    display: inline-flex;
    align-items: center;
  }

  .gl-prf-input,
  .gl-prf-select {
    width: 100%;
    height: 40px;
    padding: 8px 12px;
    font-size: 13.5px;
    color: var(--gl-text);
    background-color: #FFFFFF;
    border: 1px solid var(--gl-border-strong);
    border-radius: 10px;
    outline: none;
    transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
  }

  .gl-prf-input.has-left-icon {
    padding-left: 36px;
  }

  .gl-prf-input.has-right-btn {
    padding-right: 40px;
  }

  .gl-prf-input::placeholder {
    color: #8BA4BA;
  }

  .gl-prf-input:focus,
  .gl-prf-select:focus {
    border-color: var(--gl-accent);
    box-shadow: 0 0 0 3px rgba(106, 170, 214, 0.22);
  }

  .gl-prf-input:disabled {
    background: #F2F6FA;
    border-color: #D8E4EF;
    color: #6B8299;
    cursor: not-allowed;
  }

  .gl-prf-eye-btn {
    position: absolute;
    right: 6px;
    top: 50%;
    transform: translateY(-50%);
    width: 30px;
    height: 30px;
    border: none;
    border-radius: 7px;
    background: transparent;
    color: #7593AE;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: background-color 0.15s ease, color 0.15s ease;
  }

  .gl-prf-eye-btn:hover {
    background: var(--gl-pastel-bg);
    color: var(--gl-primary);
  }

  .gl-prf-match-hint {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    margin-top: 6px;
    font-size: 12px;
    font-weight: 600;
  }

  .gl-prf-match-hint.is-match {
    color: #1B6E4A;
  }

  .gl-prf-match-hint.is-mismatch {
    color: #B43235;
  }

  .gl-prf-tip-box {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 12px 14px;
    border-radius: 11px;
    background: var(--gl-pastel-soft);
    border: 1px solid #D4E6F6;
    color: #3D5F7D;
    font-size: 12.5px;
    line-height: 1.5;
    max-width: 520px;
  }

  .gl-prf-tip-icon {
    color: var(--gl-primary);
    flex-shrink: 0;
    margin-top: 1px;
    display: inline-flex;
  }

  .gl-prf-alert {
    padding: 11px 14px;
    border-radius: 11px;
    font-size: 13px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .gl-prf-alert.is-success {
    background: #EAF8F1;
    border: 1px solid #BCE5D0;
    color: #1B6E4A;
  }

  .gl-prf-alert.is-error {
    background: #FDEEEF;
    border: 1px solid #F5C7C9;
    color: #9E2A2B;
  }

  .gl-prf-close-btn {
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

  .gl-prf-close-btn:hover {
    opacity: 1;
    background: rgba(0, 0, 0, 0.05);
  }

  .gl-prf-hook-errors .alert {
    border-radius: 10px;
    font-size: 13px;
    margin-bottom: 0;
  }

  .gl-prf-divider-soft {
    height: 1px;
    background: #E8F1F9;
    margin: 4px 0 18px;
  }

  .gl-prf-spinner {
    width: 14px;
    height: 14px;
    border: 2px solid currentColor;
    border-right-color: transparent;
    border-radius: 50%;
    display: inline-block;
    animation: gl-prf-spin 0.65s linear infinite;
  }

  @keyframes gl-prf-spin {
    to { transform: rotate(360deg); }
  }

  .gl-prf-skeleton {
    height: 14px;
    border-radius: 6px;
    background: linear-gradient(90deg, #EDF4FB 25%, #E0EDF8 50%, #EDF4FB 75%);
    background-size: 200% 100%;
    animation: gl-prf-shimmer 1.3s ease-in-out infinite;
  }

  @keyframes gl-prf-shimmer {
    0% { background-position: 200% 0; }
    100% { background-position: -200% 0; }
  }

  @media (max-width: 767.98px) {
    .gl-prf-header,
    .gl-prf-body,
    .gl-prf-footer {
      padding-left: 16px;
      padding-right: 16px;
    }
    .gl-prf-hero {
      padding: 15px 16px;
    }
  }
`;

const Icons = {
  User: ({ size = 20 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  ),
  Edit: ({ size = 15 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  ),
  Key: ({ size = 15 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="7.5" cy="15.5" r="5.5" />
      <path d="m21 2-9.6 9.6" />
      <path d="m15.5 7.5 3 3L22 7l-3-3" />
    </svg>
  ),
  Shield: ({ size = 14 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  ),
  Lock: ({ size = 14 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  ),
  ArrowLeft: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="12 19 5 12 12 5" />
    </svg>
  ),
  Hash: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="4" y1="9" x2="20" y2="9" />
      <line x1="4" y1="15" x2="20" y2="15" />
      <line x1="10" y1="3" x2="8" y2="21" />
      <line x1="16" y1="3" x2="14" y2="21" />
    </svg>
  ),
  AtSign: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94" />
    </svg>
  ),
  Mail: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
      <polyline points="22,6 12,13 2,6" />
    </svg>
  ),
  Phone: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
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
  MapPin: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  ),
  Eye: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ),
  EyeOff: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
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
  Info: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  ),
  Close: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  ),
  Refresh: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="23 4 23 10 17 10" />
      <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
    </svg>
  ),
};

const TeacherProfileView = ({ currentUser }) => {
  const [profile, setProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Điều khiển chế độ hiển thị: 'view' | 'edit' | 'password'
  const [mode, setMode] = useState('view');
  const [statusMessage, setStatusMessage] = useState('');

  // State cho form Sửa thông tin
  const [teacherName, setTeacherName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [gender, setGender] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [address, setAddress] = useState('');

  // State cho form Đổi mật khẩu
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordErrorLocal, setPasswordErrorLocal] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  const syncFormWithProfile = useCallback((data) => {
    setTeacherName(data?.teacherName || '');
    setEmail(data?.email || '');
    setPhoneNumber(data?.phoneNumber || '');
    setGender(data?.gender || '');
    setDateOfBirth(data?.dateOfBirth ? String(data.dateOfBirth).slice(0, 10) : '');
    setAddress(data?.address || '');
  }, []);

  const fetchProfile = useCallback(async () => {
    setLoadingProfile(true);
    setLoadError('');
    try {
      const { data } = await axios.get('/api/users/teachers/me');
      setProfile(data);
      syncFormWithProfile(data);
    } catch (err) {
      console.error('Lỗi tải hồ sơ giảng viên:', err);
      setLoadError('Không thể tải thông tin hồ sơ giảng viên. Vui lòng thử lại.');
    } finally {
      setLoadingProfile(false);
    }
  }, [syncFormWithProfile]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleEnterEditMode = () => {
    syncFormWithProfile(profile);
    setStatusMessage('');
    setMode('edit');
  };

  const handleEnterPasswordMode = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordErrorLocal('');
    setShowCurrentPw(false);
    setShowNewPw(false);
    setShowConfirmPw(false);
    setStatusMessage('');
    setMode('password');
  };

  const handleCancel = () => {
    syncFormWithProfile(profile);
    setPasswordErrorLocal('');
    setShowCurrentPw(false);
    setShowNewPw(false);
    setShowConfirmPw(false);
    setMode('view');
  };

  const {
    doRequest: updateProfile,
    errors: profileErrors,
    loading: updatingProfile,
  } = useRequest({
    url: '/api/users/teachers/me',
    method: 'put',
    body: { teacherName, email, phoneNumber, gender, dateOfBirth, address },
    onSuccess: (updated) => {
      const merged = { ...profile, ...updated };
      setProfile(merged);
      syncFormWithProfile(merged);
      setStatusMessage('Cập nhật thông tin hồ sơ thành công.');
      setMode('view');
    },
  });

  const {
    doRequest: updatePassword,
    errors: passwordErrors,
    loading: updatingPassword,
  } = useRequest({
    url: '/api/users/teachers/me/password',
    method: 'put',
    body: { currentPassword, newPassword },
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrentPw(false);
      setShowNewPw(false);
      setShowConfirmPw(false);
      setStatusMessage('Đổi mật khẩu tài khoản thành công.');
      setMode('view');
    },
  });

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    await updateProfile();
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordErrorLocal('');

    if (newPassword !== confirmPassword) {
      setPasswordErrorLocal('Mật khẩu xác nhận không khớp với mật khẩu mới.');
      return;
    }

    await updatePassword();
  };

  const renderValue = (val) => {
    if (!val || String(val).trim() === '') {
      return <span className="gl-prf-field-empty">Chưa cập nhật</span>;
    }
    return <span className="gl-prf-field-value">{val}</span>;
  };

  const displayUsername = currentUser?.username || profile?.username || '—';
  const displayName =
    profile?.teacherName || currentUser?.username || profile?.username || 'Giảng viên';

  let cardContent;

  if (loadingProfile) {
    cardContent = (
      <div className="gl-prf-card">
        <div className="gl-prf-header">
          <div className="d-flex align-items-center gap-3">
            <div className="gl-prf-title-icon">
              <Icons.User />
            </div>
            <div>
              <div className="gl-prf-skeleton mb-2" style={{ width: '170px', height: '18px' }} />
              <div className="gl-prf-skeleton" style={{ width: '280px', height: '12px' }} />
            </div>
          </div>
        </div>
        <div className="gl-prf-body">
          <div
            className="gl-prf-skeleton mb-4"
            style={{ width: '100%', height: '86px', borderRadius: '14px' }}
          />
          <div className="row g-3">
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div key={idx} className="col-12 col-md-4">
                <div
                  className="gl-prf-skeleton"
                  style={{ width: '100%', height: '66px', borderRadius: '12px' }}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  } else if (loadError && !profile) {
    cardContent = (
      <div className="gl-prf-card">
        <div className="gl-prf-header">
          <div className="d-flex align-items-center gap-3">
            <div className="gl-prf-title-icon">
              <Icons.User />
            </div>
            <div>
              <h5 className="gl-prf-title">Hồ sơ cá nhân</h5>
              <div className="gl-prf-subtitle">
                Quản lý thông tin định danh, liên hệ và bảo mật tài khoản giảng viên
              </div>
            </div>
          </div>
        </div>
        <div className="gl-prf-body">
          <div className="gl-prf-alert is-error" role="alert">
            <div className="d-flex align-items-center gap-2">
              <Icons.Alert />
              <span>{loadError}</span>
            </div>
            <button
              type="button"
              onClick={fetchProfile}
              className="gl-prf-btn-soft"
              style={{ height: '30px', fontSize: '12.5px', padding: '0 12px' }}
            >
              <Icons.Refresh />
              Thử lại
            </button>
          </div>
        </div>
      </div>
    );
  } else {
    const headerTitle =
      mode === 'edit'
        ? 'Cập nhật thông tin cá nhân'
        : mode === 'password'
        ? 'Đổi mật khẩu tài khoản'
        : 'Hồ sơ cá nhân';

    const headerSubtitle =
      mode === 'edit'
        ? 'Chỉnh sửa thông tin liên hệ cá nhân của bạn'
        : mode === 'password'
        ? 'Nhập mật khẩu hiện tại và thiết lập mật khẩu mới'
        : 'Quản lý thông tin định danh, liên hệ và bảo mật tài khoản giảng viên';

    const isConfirmMismatch =
      confirmPassword.length > 0 && newPassword !== confirmPassword;
    const isConfirmMatch =
      confirmPassword.length > 0 && newPassword === confirmPassword;

    cardContent = (
      <div className="gl-prf-card">
        {/* Thanh tiêu đề & Nút điều hướng chức năng */}
        <div className="gl-prf-header">
          {mode !== 'view' && (
            <button
              type="button"
              disabled={updatingProfile || updatingPassword}
              onClick={handleCancel}
              className="gl-prf-btn-back"
            >
              <Icons.ArrowLeft />
              Quay lại hồ sơ cá nhân
            </button>
          )}

          <div className="d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-3">
            <div className="d-flex align-items-center gap-3">
              <div className="gl-prf-title-icon">
                {mode === 'edit' ? (
                  <Icons.Edit size={19} />
                ) : mode === 'password' ? (
                  <Icons.Key size={19} />
                ) : (
                  <Icons.User />
                )}
              </div>
              <div>
                <h5 className="gl-prf-title">{headerTitle}</h5>
                <div className="gl-prf-subtitle">{headerSubtitle}</div>
              </div>
            </div>

            {mode === 'view' && (
              <div className="d-flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleEnterEditMode}
                  className="gl-prf-btn-primary"
                >
                  <Icons.Edit size={14} />
                  Sửa thông tin
                </button>
                <button
                  type="button"
                  onClick={handleEnterPasswordMode}
                  className="gl-prf-btn-soft"
                >
                  <Icons.Key size={14} />
                  Đổi mật khẩu
                </button>
              </div>
            )}
          </div>
        </div>

        {/* TRẠNG THÁI 1: HIỂN THỊ THÔNG TIN (READ-ONLY) */}
        {mode === 'view' && (
          <div className="gl-prf-body">
            {statusMessage && (
              <div className="gl-prf-alert is-success mb-4" role="status">
                <div className="d-flex align-items-center gap-2">
                  <Icons.CheckCircle />
                  <span>{statusMessage}</span>
                </div>
                <button
                  type="button"
                  className="gl-prf-close-btn"
                  aria-label="Đóng thông báo"
                  onClick={() => setStatusMessage('')}
                >
                  <Icons.Close />
                </button>
              </div>
            )}

            {/* Khung tóm tắt giảng viên */}
            <div className="gl-prf-hero">
              <div className="gl-prf-avatar">{getNameInitial(displayName)}</div>
              <div className="min-w-0">
                <div className="gl-prf-hero-name">{displayName}</div>
                <div className="gl-prf-hero-meta">
                  <span className="gl-prf-role-pill">
                    <Icons.Shield size={12} />
                    Giảng viên
                  </span>
                  {profile?.teacherId && (
                    <span className="gl-prf-code-pill">{profile.teacherId}</span>
                  )}
                  {displayUsername !== '—' && (
                    <span className="gl-prf-hero-username">@{displayUsername}</span>
                  )}
                </div>
              </div>
            </div>

            <div className="d-flex flex-column gap-4">
              {/* Nhóm 1: Thông tin tài khoản */}
              <section>
                <div className="gl-prf-section-head">
                  <Icons.Shield size={14} />
                  Thông tin tài khoản
                </div>
                <div className="row g-3">
                  <div className="col-12 col-md-4">
                    <div className="gl-prf-field-card">
                      <div className="gl-prf-field-label">
                        <span className="gl-prf-field-label-icon">
                          <Icons.Hash />
                        </span>
                        Mã giảng viên
                      </div>
                      <div>{renderValue(profile?.teacherId)}</div>
                    </div>
                  </div>
                  <div className="col-12 col-md-4">
                    <div className="gl-prf-field-card">
                      <div className="gl-prf-field-label">
                        <span className="gl-prf-field-label-icon">
                          <Icons.AtSign />
                        </span>
                        Tên đăng nhập
                      </div>
                      <div>{renderValue(displayUsername !== '—' ? displayUsername : '')}</div>
                    </div>
                  </div>
                  <div className="col-12 col-md-4">
                    <div className="gl-prf-field-card">
                      <div className="gl-prf-field-label">
                        <span className="gl-prf-field-label-icon">
                          <Icons.Shield size={13} />
                        </span>
                        Vai trò hệ thống
                      </div>
                      <div>
                        <span className="gl-prf-role-pill">Giảng viên</span>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Nhóm 2: Thông tin cá nhân & Liên hệ */}
              <section>
                <div className="gl-prf-section-head">
                  <Icons.User size={14} />
                  Thông tin cá nhân & Liên hệ
                </div>
                <div className="row g-3">
                  <div className="col-12 col-md-4">
                    <div className="gl-prf-field-card">
                      <div className="gl-prf-field-label">
                        <span className="gl-prf-field-label-icon">
                          <Icons.User size={13} />
                        </span>
                        Họ và tên
                      </div>
                      <div>{renderValue(profile?.teacherName)}</div>
                    </div>
                  </div>
                  <div className="col-12 col-md-4">
                    <div className="gl-prf-field-card">
                      <div className="gl-prf-field-label">Giới tính</div>
                      <div>{renderValue(profile?.gender)}</div>
                    </div>
                  </div>
                  <div className="col-12 col-md-4">
                    <div className="gl-prf-field-card">
                      <div className="gl-prf-field-label">
                        <span className="gl-prf-field-label-icon">
                          <Icons.Calendar />
                        </span>
                        Ngày sinh
                      </div>
                      <div>{renderValue(formatDisplayDate(profile?.dateOfBirth))}</div>
                    </div>
                  </div>
                  <div className="col-12 col-md-4">
                    <div className="gl-prf-field-card">
                      <div className="gl-prf-field-label">
                        <span className="gl-prf-field-label-icon">
                          <Icons.Phone />
                        </span>
                        Số điện thoại
                      </div>
                      <div>{renderValue(profile?.phoneNumber)}</div>
                    </div>
                  </div>
                  <div className="col-12 col-md-8">
                    <div className="gl-prf-field-card">
                      <div className="gl-prf-field-label">
                        <span className="gl-prf-field-label-icon">
                          <Icons.Mail />
                        </span>
                        Email
                      </div>
                      <div>{renderValue(profile?.email)}</div>
                    </div>
                  </div>
                  <div className="col-12">
                    <div className="gl-prf-field-card">
                      <div className="gl-prf-field-label">
                        <span className="gl-prf-field-label-icon">
                          <Icons.MapPin />
                        </span>
                        Địa chỉ liên hệ
                      </div>
                      <div>{renderValue(profile?.address)}</div>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          </div>
        )}

        {/* TRẠNG THÁI 2: BIỂU MẪU SỬA THÔNG TIN */}
        {mode === 'edit' && (
          <form onSubmit={handleProfileSubmit}>
            <div className="gl-prf-body">
              <div className="row g-3 mb-3">
                <div className="col-12 col-md-6">
                  <label htmlFor="prfTeacherId" className="gl-prf-label is-muted">
                    Mã giảng viên (Không thể thay đổi)
                  </label>
                  <div className="gl-prf-input-wrap">
                    <span className="gl-prf-input-icon">
                      <Icons.Lock size={14} />
                    </span>
                    <input
                      id="prfTeacherId"
                      type="text"
                      className="gl-prf-input has-left-icon"
                      value={profile?.teacherId || ''}
                      disabled
                    />
                  </div>
                </div>

                <div className="col-12 col-md-6">
                  <label htmlFor="prfUsername" className="gl-prf-label is-muted">
                    Tên đăng nhập (Không thể thay đổi)
                  </label>
                  <div className="gl-prf-input-wrap">
                    <span className="gl-prf-input-icon">
                      <Icons.Lock size={14} />
                    </span>
                    <input
                      id="prfUsername"
                      type="text"
                      className="gl-prf-input has-left-icon"
                      value={currentUser?.username || profile?.username || ''}
                      disabled
                    />
                  </div>
                </div>
              </div>

              <div className="gl-prf-divider-soft" />

              <div className="row g-3">
                <div className="col-12 col-md-6">
                  <label htmlFor="prfTeacherName" className="gl-prf-label">
                    Họ và tên <span style={{ color: '#C64545' }}>*</span>
                  </label>
                  <input
                    id="prfTeacherName"
                    type="text"
                    className="gl-prf-input"
                    value={teacherName}
                    onChange={(e) => setTeacherName(e.target.value)}
                    required
                  />
                </div>

                <div className="col-12 col-md-6">
                  <label htmlFor="prfEmail" className="gl-prf-label">
                    Email
                  </label>
                  <input
                    id="prfEmail"
                    type="email"
                    className="gl-prf-input"
                    placeholder="example@glassic.dev"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <div className="col-12 col-md-4">
                  <label htmlFor="prfPhone" className="gl-prf-label">
                    Số điện thoại
                  </label>
                  <input
                    id="prfPhone"
                    type="text"
                    className="gl-prf-input"
                    placeholder="09xxxxxxxx"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                  />
                </div>

                <div className="col-12 col-md-4">
                  <label htmlFor="prfGender" className="gl-prf-label">
                    Giới tính
                  </label>
                  <select
                    id="prfGender"
                    className="form-select gl-prf-select"
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                  >
                    <option value="">-- Chọn giới tính --</option>
                    <option value="Nam">Nam</option>
                    <option value="Nữ">Nữ</option>
                    <option value="Khác">Khác</option>
                  </select>
                </div>

                <div className="col-12 col-md-4">
                  <label htmlFor="prfDob" className="gl-prf-label">
                    Ngày sinh
                  </label>
                  <input
                    id="prfDob"
                    type="date"
                    className="gl-prf-input"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                  />
                </div>

                <div className="col-12">
                  <label htmlFor="prfAddress" className="gl-prf-label">
                    Địa chỉ
                  </label>
                  <input
                    id="prfAddress"
                    type="text"
                    className="gl-prf-input"
                    placeholder="Nhập địa chỉ liên hệ"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>
              </div>

              {profileErrors && (
                <div className="gl-prf-hook-errors mt-3">{profileErrors}</div>
              )}
            </div>

            <div className="gl-prf-footer">
              <button
                type="button"
                disabled={updatingProfile}
                onClick={handleCancel}
                className="gl-prf-btn-ghost"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={updatingProfile}
                className="gl-prf-btn-primary"
              >
                {updatingProfile ? <span className="gl-prf-spinner" /> : <Icons.Check />}
                {updatingProfile ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            </div>
          </form>
        )}

        {/* TRẠNG THÁI 3: BIỂU MẪU ĐỔI MẬT KHẨU */}
        {mode === 'password' && (
          <form onSubmit={handlePasswordSubmit}>
            <div className="gl-prf-body">
              <div className="gl-prf-tip-box mb-4">
                <span className="gl-prf-tip-icon">
                  <Icons.Info />
                </span>
                <span>
                  Sử dụng mật khẩu tối thiểu 6 ký tự, kết hợp chữ và số để tăng cường bảo mật cho tài khoản giảng viên.
                </span>
              </div>

              <div className="row g-3" style={{ maxWidth: '520px' }}>
                <div className="col-12">
                  <label htmlFor="prfCurrentPw" className="gl-prf-label">
                    Mật khẩu hiện tại <span style={{ color: '#C64545' }}>*</span>
                  </label>
                  <div className="gl-prf-input-wrap">
                    <span className="gl-prf-input-icon">
                      <Icons.Lock size={14} />
                    </span>
                    <input
                      id="prfCurrentPw"
                      type={showCurrentPw ? 'text' : 'password'}
                      autoComplete="current-password"
                      className="gl-prf-input has-left-icon has-right-btn"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="gl-prf-eye-btn"
                      aria-label={showCurrentPw ? 'Ẩn mật khẩu hiện tại' : 'Hiện mật khẩu hiện tại'}
                      onClick={() => setShowCurrentPw((prev) => !prev)}
                    >
                      {showCurrentPw ? <Icons.EyeOff /> : <Icons.Eye />}
                    </button>
                  </div>
                </div>

                <div className="col-12">
                  <label htmlFor="prfNewPw" className="gl-prf-label">
                    Mật khẩu mới (tối thiểu 6 ký tự) <span style={{ color: '#C64545' }}>*</span>
                  </label>
                  <div className="gl-prf-input-wrap">
                    <span className="gl-prf-input-icon">
                      <Icons.Key size={14} />
                    </span>
                    <input
                      id="prfNewPw"
                      type={showNewPw ? 'text' : 'password'}
                      autoComplete="new-password"
                      className="gl-prf-input has-left-icon has-right-btn"
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        if (passwordErrorLocal) setPasswordErrorLocal('');
                      }}
                      required
                    />
                    <button
                      type="button"
                      className="gl-prf-eye-btn"
                      aria-label={showNewPw ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'}
                      onClick={() => setShowNewPw((prev) => !prev)}
                    >
                      {showNewPw ? <Icons.EyeOff /> : <Icons.Eye />}
                    </button>
                  </div>
                </div>

                <div className="col-12">
                  <label htmlFor="prfConfirmPw" className="gl-prf-label">
                    Xác nhận mật khẩu mới <span style={{ color: '#C64545' }}>*</span>
                  </label>
                  <div className="gl-prf-input-wrap">
                    <span className="gl-prf-input-icon">
                      <Icons.Key size={14} />
                    </span>
                    <input
                      id="prfConfirmPw"
                      type={showConfirmPw ? 'text' : 'password'}
                      autoComplete="new-password"
                      className="gl-prf-input has-left-icon has-right-btn"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (passwordErrorLocal) setPasswordErrorLocal('');
                      }}
                      required
                    />
                    <button
                      type="button"
                      className="gl-prf-eye-btn"
                      aria-label={showConfirmPw ? 'Ẩn mật khẩu xác nhận' : 'Hiện mật khẩu xác nhận'}
                      onClick={() => setShowConfirmPw((prev) => !prev)}
                    >
                      {showConfirmPw ? <Icons.EyeOff /> : <Icons.Eye />}
                    </button>
                  </div>
                  {isConfirmMatch && (
                    <div className="gl-prf-match-hint is-match">
                      <Icons.CheckCircle />
                      Mật khẩu xác nhận khớp
                    </div>
                  )}
                  {isConfirmMismatch && (
                    <div className="gl-prf-match-hint is-mismatch">
                      <Icons.Alert />
                      Mật khẩu xác nhận chưa khớp
                    </div>
                  )}
                </div>
              </div>

              {passwordErrorLocal && (
                <div className="gl-prf-alert is-error mt-3" role="alert" style={{ maxWidth: '520px' }}>
                  <div className="d-flex align-items-center gap-2">
                    <Icons.Alert />
                    <span>{passwordErrorLocal}</span>
                  </div>
                  <button
                    type="button"
                    className="gl-prf-close-btn"
                    aria-label="Đóng thông báo lỗi"
                    onClick={() => setPasswordErrorLocal('')}
                  >
                    <Icons.Close />
                  </button>
                </div>
              )}

              {passwordErrors && (
                <div className="gl-prf-hook-errors mt-3" style={{ maxWidth: '520px' }}>
                  {passwordErrors}
                </div>
              )}
            </div>

            <div className="gl-prf-footer">
              <button
                type="button"
                disabled={updatingPassword}
                onClick={handleCancel}
                className="gl-prf-btn-ghost"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={updatingPassword}
                className="gl-prf-btn-primary"
              >
                {updatingPassword ? <span className="gl-prf-spinner" /> : <Icons.Check />}
                {updatingPassword ? 'Đang cập nhật...' : 'Xác nhận đổi mật khẩu'}
              </button>
            </div>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="gl-prf-root">
      <style>{SCOPED_STYLES}</style>
      {cardContent}
    </div>
  );
};

export default TeacherProfileView;