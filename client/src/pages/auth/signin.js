import { useState, useEffect } from 'react';
import Router, { useRouter } from 'next/router';
import Link from 'next/link';
import axios from 'axios';
import useRequest from '../../hooks/use-request';

const GOOGLE_ERROR_MESSAGES = {
  google_not_registered:
    'Email Google này chưa được cấp tài khoản trong hệ thống Glassic. Vui lòng liên hệ quản trị viên nhà trường.',
  google_account_mismatch:
    'Tài khoản này đã được liên kết với một tài khoản Google khác. Vui lòng sử dụng đúng tài khoản Google ban đầu.',
  google_email_unverified:
    'Email của tài khoản Google này chưa được xác minh.',
  google_cancelled:
    'Bạn đã hủy quá trình đăng nhập bằng Google.',
  google_invalid_state:
    'Phiên đăng nhập Google đã hết hạn hoặc không hợp lệ. Vui lòng thử lại.',
  google_not_configured:
    'Đăng nhập bằng Google chưa được cấu hình trên máy chủ.',
  google_auth_failed:
    'Không thể xác thực với Google vào lúc này. Vui lòng thử lại sau.'
};

export default () => {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState(false);

  const queryErrorCode =
    typeof router.query?.error === 'string' ? router.query.error : '';
  const googleErrorMessage = queryErrorCode
    ? GOOGLE_ERROR_MESSAGES[queryErrorCode] || 'Đăng nhập bằng Google thất bại. Vui lòng thử lại.'
    : '';

  useEffect(() => {
    let active = true;
    axios
      .get('/api/users/auth/config')
      .then(({ data }) => {
        if (active) setGoogleEnabled(Boolean(data?.googleEnabled));
      })
      .catch(() => {
        if (active) setGoogleEnabled(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const { doRequest, errors, loading } = useRequest({
    url: '/api/users/signin',
    method: 'post',
    body: { identifier: identifier.trim(), password },
    onSuccess: () => Router.push('/')
  });

  const onSubmit = async (event) => {
    event.preventDefault();
    await doRequest();
  };

  return (
    <div
      className="container d-flex align-items-center justify-content-center py-5"
      style={{ minHeight: 'calc(100vh - 110px)' }}
    >
      <div className="w-100" style={{ maxWidth: '420px' }}>
        <div className="card border rounded-1 bg-white shadow-sm">
          <div className="card-body p-4 p-sm-5">
            {/* Header căn giữa */}
            <div className="text-center mb-4">
              <span
                className="badge text-bg-light border text-secondary rounded-1 mb-2 px-2 py-1 fw-semibold"
                style={{ fontSize: '11px', letterSpacing: '0.4px' }}
              >
                HỆ THỐNG GLASSIC
              </span>
              <h3 className="fw-bold text-dark mb-1">Đăng Nhập</h3>
              <p className="text-secondary small mb-0">
                Nhập tên đăng nhập hoặc email để truy cập hệ thống
              </p>
            </div>

            {googleErrorMessage && (
              <div className="alert alert-danger rounded-1 border py-2 px-3 small mb-3" role="alert">
                {googleErrorMessage}
              </div>
            )}

            <form onSubmit={onSubmit}>
              <div className="mb-3">
                <label className="form-label small fw-semibold text-dark mb-1">
                  Tên đăng nhập hoặc Email
                </label>
                <input
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  autoComplete="username"
                  className="form-control rounded-1"
                  style={{ fontSize: '14px', padding: '0.5rem 0.75rem' }}
                  placeholder="VD: nguyenvanan hoặc an@gmail.com"
                  autoFocus
                />
              </div>

              <div className="mb-3">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <label className="form-label small fw-semibold text-dark mb-0">
                    Mật khẩu
                  </label>
                  <Link
                    href="/auth/forgot-password"
                    className="small fw-semibold text-primary text-decoration-none"
                    style={{ fontSize: '12.5px' }}
                  >
                    Quên mật khẩu?
                  </Link>
                </div>
                <div className="input-group">
                  <input
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    className="form-control rounded-start-1 border-end-0"
                    style={{ fontSize: '14px', padding: '0.5rem 0.75rem' }}
                    placeholder="Nhập mật khẩu..."
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiển thị mật khẩu'}
                    title={showPassword ? 'Ẩn mật khẩu' : 'Hiển thị mật khẩu'}
                    className="btn btn-outline-secondary rounded-end-1 border-start-0 d-flex align-items-center justify-content-center bg-white text-secondary"
                    style={{ borderColor: '#dee2e6', width: '42px' }}
                  >
                    {showPassword ? (
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                        <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {errors}

              <button
                type="submit"
                disabled={loading}
                className="btn btn-dark w-100 fw-semibold rounded-1 py-2 mt-2"
                style={{ fontSize: '14px' }}
              >
                {loading ? 'Đang xác thực...' : 'Đăng Nhập'}
              </button>
            </form>

            {googleEnabled && (
              <>
                <div className="d-flex align-items-center my-3">
                  <hr className="flex-grow-1 m-0" />
                  <span className="px-3 text-secondary" style={{ fontSize: '12px' }}>
                    hoặc
                  </span>
                  <hr className="flex-grow-1 m-0" />
                </div>

                <a
                  href="/api/users/auth/google"
                  className="btn btn-outline-dark w-100 fw-semibold rounded-1 py-2 d-flex align-items-center justify-content-center gap-2"
                  style={{ fontSize: '14px' }}
                >
                  Đăng nhập bằng Google
                </a>
                <div className="text-secondary text-center mt-2" style={{ fontSize: '11.5px' }}>
                  Dành cho tài khoản đã được nhà trường cấp email trong hệ thống.
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
