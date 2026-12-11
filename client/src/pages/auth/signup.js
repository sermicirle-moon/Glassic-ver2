import { useState, useEffect } from 'react';
import Router, { useRouter } from 'next/router';
import Link from 'next/link';
import axios from 'axios';
import { USERNAME_PATTERN } from '../../utils/username-helper';

const SETUP_GOOGLE_ERRORS = {
  setup_already_completed:
    'Hệ thống đã được khởi tạo Quản trị viên tối cao. Cổng đăng ký đã đóng.',
  google_email_in_use:
    'Email Google này đã tồn tại trong hệ thống.',
  google_email_unverified:
    'Email của tài khoản Google này chưa được xác minh.',
  google_cancelled:
    'Bạn đã hủy quá trình đăng ký bằng Google.',
  google_invalid_state:
    'Phiên xác thực Google đã hết hạn. Vui lòng thử lại.',
  google_auth_failed:
    'Không thể xác thực với Google vào lúc này. Vui lòng thử lại sau.'
};

export default () => {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [requiresSetup, setRequiresSetup] = useState(false);
  const [requiresSetupKey, setRequiresSetupKey] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState(false);

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [setupKey, setSetupKey] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMessages, setErrorMessages] = useState([]);
  const [createdAdmin, setCreatedAdmin] = useState(null);

  const queryErrorCode =
    typeof router.query?.error === 'string' ? router.query.error : '';
  const queryErrorMessage = queryErrorCode
    ? SETUP_GOOGLE_ERRORS[queryErrorCode] || 'Không thể khởi tạo bằng Google. Vui lòng thử lại.'
    : '';

  useEffect(() => {
    let active = true;
    axios
      .get('/api/users/setup-status')
      .then(({ data }) => {
        if (!active) return;
        setRequiresSetup(Boolean(data?.requiresSetup));
        setRequiresSetupKey(Boolean(data?.requiresSetupKey));
        setGoogleEnabled(Boolean(data?.googleEnabled));
      })
      .catch(() => {
        if (!active) return;
        setRequiresSetup(false);
      })
      .finally(() => {
        if (active) setChecking(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const extractErrors = (err, fallback) => {
    const apiErrors = err.response?.data?.errors;
    if (Array.isArray(apiErrors) && apiErrors.length > 0) {
      return apiErrors.map((item) => item.message);
    }
    return [err.response?.data?.message || fallback];
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    setErrorMessages([]);

    if (!USERNAME_PATTERN.test(username.trim())) {
      setErrorMessages([
        'Tên đăng nhập chỉ được chứa chữ cái, số, dấu chấm (.), gạch dưới (_) hoặc gạch nối (-), độ dài 3-30 ký tự.'
      ]);
      return;
    }

    if (password.trim().length < 6) {
      setErrorMessages(['Mật khẩu phải có ít nhất 6 ký tự.']);
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessages(['Mật khẩu xác nhận không khớp.']);
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await axios.post('/api/users/signup', {
        username: username.trim(),
        email: email.trim() || undefined,
        password,
        setupKey: requiresSetupKey ? setupKey.trim() : undefined
      });
      setCreatedAdmin(data);
    } catch (err) {
      setErrorMessages(extractErrors(err, 'Không thể khởi tạo tài khoản quản trị.'));
      setSubmitting(false);
    }
  };

  const handleGoogleSetup = async () => {
    setErrorMessages([]);

    if (requiresSetupKey && !setupKey.trim()) {
      setErrorMessages(['Vui lòng nhập Mã khóa khởi tạo (ADMIN_SETUP_KEY) trước khi tiếp tục với Google.']);
      return;
    }

    if (username.trim() && !USERNAME_PATTERN.test(username.trim())) {
      setErrorMessages([
        'Tên đăng nhập tùy chọn không hợp lệ (chỉ gồm chữ, số, ., _, -, độ dài 3-30 ký tự).'
      ]);
      return;
    }

    setGoogleLoading(true);
    try {
      const { data } = await axios.post('/api/users/auth/google/setup-init', {
        setupKey: requiresSetupKey ? setupKey.trim() : undefined,
        username: username.trim() || undefined
      });
      if (data?.authUrl) {
        window.location.href = data.authUrl;
      } else {
        setErrorMessages(['Không thể khởi tạo liên kết xác thực Google.']);
        setGoogleLoading(false);
      }
    } catch (err) {
      setErrorMessages(extractErrors(err, 'Không thể khởi tạo Super Admin bằng Google.'));
      setGoogleLoading(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-12 col-md-6 col-lg-5">
          <div className="card border rounded-1 bg-white">
            <div className="card-body p-4">
              {checking ? (
                <div className="py-4 text-center text-secondary small">
                  Đang kiểm tra trạng thái khởi tạo hệ thống...
                </div>
              ) : createdAdmin ? (
                <div>
                  <span className="badge text-bg-dark rounded-1 mb-2 fw-normal">
                    Khởi tạo hoàn tất
                  </span>
                  <h5 className="fw-bold text-dark mb-2">Đã Tạo Tài Khoản Super Admin</h5>
                  <p className="text-secondary small mb-3">
                    Cổng đăng ký công khai hiện đã tự động khóa. Bạn có thể đăng nhập về sau bằng tên đăng nhập hoặc email dưới đây:
                  </p>
                  <div className="border rounded-1 bg-light p-3 mb-4 small">
                    <div className="mb-1">
                      <strong>Tên đăng nhập:</strong>{' '}
                      <code className="text-dark bg-white px-2 py-0.5 border rounded-1">
                        {createdAdmin.username}
                      </code>
                    </div>
                    {createdAdmin.email && (
                      <div>
                        <strong>Email:</strong> {createdAdmin.email}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => Router.push('/')}
                    className="btn btn-dark btn-sm w-100 fw-semibold rounded-1 py-2"
                  >
                    Vào Hệ Thống Glassic
                  </button>
                </div>
              ) : !requiresSetup ? (
                <div>
                  <span className="badge text-bg-light border text-secondary rounded-1 mb-2">
                    Bảo mật hệ thống
                  </span>
                  <h5 className="fw-bold text-dark mb-2">Đăng Ký Công Khai Đã Bị Khóa</h5>
                  <p className="text-secondary small mb-4">
                    Hệ thống Glassic đã được khởi tạo Quản trị viên tối cao (SUPER_ADMIN). Để đảm bảo an toàn, cổng đăng ký tài khoản công khai đã đóng. Vui lòng đăng nhập bằng tài khoản được cấp hoặc liên hệ quản trị viên nhà trường.
                  </p>
                  <div className="d-flex gap-2">
                    <Link href="/auth/signin" className="btn btn-dark btn-sm rounded-1 px-4">
                      Đi tới Đăng nhập
                    </Link>
                    <Link href="/" className="btn btn-outline-secondary btn-sm rounded-1 px-3">
                      Trang chủ
                    </Link>
                  </div>
                </div>
              ) : (
                <>
                  <div className="mb-4">
                    <span className="badge text-bg-dark border rounded-1 mb-2 fw-normal">
                      Khởi tạo 1 lần duy nhất
                    </span>
                    <h4 className="fw-bold text-dark mb-1">Khởi Tạo Super Admin</h4>
                    <p className="text-secondary small mb-0">
                      Tạo tài khoản Quản trị viên tối cao đầu tiên cho hệ thống Glassic. Sau khi hoàn tất, trang này sẽ tự động khóa.
                    </p>
                  </div>

                  {queryErrorMessage && (
                    <div className="alert alert-danger rounded-1 border py-2 px-3 small mb-3" role="alert">
                      {queryErrorMessage}
                    </div>
                  )}

                  {errorMessages.length > 0 && (
                    <div className="alert alert-danger rounded-1 border py-2 px-3 small mb-3" role="alert">
                      <ul className="mb-0 ps-3">
                        {errorMessages.map((msg, idx) => (
                          <li key={idx}>{msg}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <form onSubmit={onSubmit}>
                    <div className="mb-3">
                      <label className="form-label small fw-semibold text-secondary">
                        Tên đăng nhập (Username) *
                      </label>
                      <input
                        required
                        minLength={3}
                        maxLength={30}
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className="form-control form-control-sm rounded-1"
                        placeholder="VD: superadmin_glassic"
                        autoFocus
                      />
                      <div className="form-text" style={{ fontSize: '11px' }}>
                        Chỉ gồm chữ cái, số, dấu chấm (.), gạch dưới (_), gạch nối (-). Không chứa @ hoặc dấu cách.
                      </div>
                    </div>

                    <div className="mb-3">
                      <label className="form-label small fw-semibold text-secondary">
                        Email quản trị <span className="text-muted fw-normal">(Khuyên nhập để dùng Google & Quên MK)</span>
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="form-control form-control-sm rounded-1"
                        placeholder="admin@gmail.com"
                      />
                    </div>

                    <div className="mb-3">
                      <label className="form-label small fw-semibold text-secondary">
                        Mật khẩu quản trị *
                      </label>
                      <input
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        type="password"
                        autoComplete="new-password"
                        className="form-control form-control-sm rounded-1"
                        placeholder="Tối thiểu 6 ký tự..."
                      />
                    </div>

                    <div className="mb-3">
                      <label className="form-label small fw-semibold text-secondary">
                        Xác nhận mật khẩu *
                      </label>
                      <input
                        required
                        minLength={6}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        type="password"
                        autoComplete="new-password"
                        className="form-control form-control-sm rounded-1"
                        placeholder="Nhập lại mật khẩu..."
                      />
                    </div>

                    {requiresSetupKey && (
                      <div className="mb-3">
                        <label className="form-label small fw-semibold text-secondary">
                          Mã khóa khởi tạo (ADMIN_SETUP_KEY) *
                        </label>
                        <input
                          required
                          type="password"
                          value={setupKey}
                          onChange={(e) => setSetupKey(e.target.value)}
                          className="form-control form-control-sm rounded-1 font-monospace"
                          placeholder="Nhập mã khóa khởi tạo từ máy chủ..."
                        />
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting || googleLoading}
                      className="btn btn-dark btn-sm w-100 fw-semibold rounded-1 py-2 mt-2"
                    >
                      {submitting ? 'Đang khởi tạo...' : 'Khởi Tạo Super Admin'}
                    </button>
                  </form>

                  {googleEnabled && (
                    <>
                      <div className="d-flex align-items-center my-3">
                        <hr className="flex-grow-1 m-0" />
                        <span className="px-2 text-secondary" style={{ fontSize: '11.5px' }}>
                          hoặc đăng ký nhanh
                        </span>
                        <hr className="flex-grow-1 m-0" />
                      </div>

                      <button
                        type="button"
                        disabled={submitting || googleLoading}
                        onClick={handleGoogleSetup}
                        className="btn btn-outline-dark btn-sm w-100 fw-semibold rounded-1 py-2"
                      >
                        {googleLoading ? 'Đang chuyển tới Google...' : 'Đăng ký Super Admin bằng Google'}
                      </button>
                      <div className="text-secondary text-center mt-2" style={{ fontSize: '11px' }}>
                        Hệ thống sẽ tự lấy Email từ Google và đặt tên đăng nhập (nếu bạn để trống ô Tên đăng nhập).
                      </div>
                    </>
                  )}

                  <div className="mt-4 pt-3 text-center border-top">
                    <p className="text-secondary small mb-0">
                      Đã có tài khoản?{' '}
                      <Link href="/auth/signin" className="text-dark fw-semibold text-decoration-none">
                        Quay lại Đăng nhập
                      </Link>
                    </p>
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
