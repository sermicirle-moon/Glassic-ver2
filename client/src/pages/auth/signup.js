import { useState, useEffect } from 'react';
import Router from 'next/router';
import Link from 'next/link';
import axios from 'axios';

export default () => {
  const [checking, setChecking] = useState(true);
  const [requiresSetup, setRequiresSetup] = useState(false);
  const [requiresSetupKey, setRequiresSetupKey] = useState(false);

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [setupKey, setSetupKey] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessages, setErrorMessages] = useState([]);

  useEffect(() => {
    let active = true;
    axios
      .get('/api/users/setup-status')
      .then(({ data }) => {
        if (!active) return;
        setRequiresSetup(Boolean(data?.requiresSetup));
        setRequiresSetupKey(Boolean(data?.requiresSetupKey));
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

  const onSubmit = async (event) => {
    event.preventDefault();
    setErrorMessages([]);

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
      await axios.post('/api/users/signup', {
        username: username.trim(),
        email: email.trim() || undefined,
        password,
        setupKey: requiresSetupKey ? setupKey.trim() : undefined
      });
      Router.push('/');
    } catch (err) {
      const apiErrors = err.response?.data?.errors;
      if (Array.isArray(apiErrors) && apiErrors.length > 0) {
        setErrorMessages(apiErrors.map((item) => item.message));
      } else {
        setErrorMessages([err.response?.data?.message || 'Không thể khởi tạo tài khoản quản trị.']);
      }
      setSubmitting(false);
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
                        Tên tài khoản (Username) *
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
                    </div>

                    <div className="mb-3">
                      <label className="form-label small fw-semibold text-secondary">
                        Email quản trị <span className="text-muted fw-normal">(Tùy chọn)</span>
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="form-control form-control-sm rounded-1"
                        placeholder="admin@glassic.edu.vn"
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
                      disabled={submitting}
                      className="btn btn-dark btn-sm w-100 fw-semibold rounded-1 py-2 mt-2"
                    >
                      {submitting ? 'Đang khởi tạo...' : 'Khởi Tạo Super Admin'}
                    </button>
                  </form>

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
