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
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-12 col-md-6 col-lg-4">
          <div className="card border rounded-1 bg-white">
            <div className="card-body p-4">
              <div className="mb-4">
                <span className="badge text-bg-light border text-secondary rounded-1 mb-2">
                  Hệ thống Glassic
                </span>
                <h4 className="fw-bold text-dark mb-1">Đăng Nhập</h4>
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
                  <label className="form-label small fw-semibold text-secondary">
                    Tên đăng nhập hoặc Email
                  </label>
                  <input
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    autoComplete="username"
                    className="form-control form-control-sm rounded-1"
                    placeholder="VD: nguyenvanan hoặc an@gmail.com"
                    autoFocus
                  />
                </div>

                <div className="mb-3">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <label className="form-label small fw-semibold text-secondary mb-0">
                      Mật khẩu
                    </label>
                    <Link
                      href="/auth/forgot-password"
                      className="small text-secondary text-decoration-none"
                      style={{ fontSize: '12px' }}
                    >
                      Quên mật khẩu?
                    </Link>
                  </div>
                  <input
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    type="password"
                    autoComplete="current-password"
                    className="form-control form-control-sm rounded-1"
                    placeholder="Nhập mật khẩu..."
                  />
                </div>

                {errors}

                <button
                  type="submit"
                  disabled={loading}
                  className="btn btn-dark btn-sm w-100 fw-semibold rounded-1 py-2 mt-2"
                >
                  {loading ? 'Đang xác thực...' : 'Đăng Nhập'}
                </button>
              </form>

              {googleEnabled && (
                <>
                  <div className="d-flex align-items-center my-3">
                    <hr className="flex-grow-1 m-0" />
                    <span className="px-2 text-secondary" style={{ fontSize: '11.5px' }}>
                      hoặc
                    </span>
                    <hr className="flex-grow-1 m-0" />
                  </div>

                  <a
                    href="/api/users/auth/google"
                    className="btn btn-outline-dark btn-sm w-100 fw-semibold rounded-1 py-2"
                  >
                    Đăng nhập bằng Google
                  </a>
                  <div className="text-secondary text-center mt-2" style={{ fontSize: '11px' }}>
                    Dành cho tài khoản đã được nhà trường cấp email trong hệ thống.
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
