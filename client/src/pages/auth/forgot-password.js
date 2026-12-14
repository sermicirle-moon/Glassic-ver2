import { useState, useEffect } from 'react';
import Link from 'next/link';
import axios from 'axios';

export default () => {
  const [step, setStep] = useState(1); // 1: Nhập định danh, 2: Nhập OTP & MK mới, 3: Hoàn tất
  const [identifier, setIdentifier] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [infoMessage, setInfoMessage] = useState('');
  const [errorMessages, setErrorMessages] = useState([]);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const extractErrors = (err, fallback) => {
    const apiErrors = err.response?.data?.errors;
    if (Array.isArray(apiErrors) && apiErrors.length > 0) {
      return apiErrors.map((item) => item.message);
    }
    return [err.response?.data?.message || fallback];
  };

  const handleRequestOtp = async (event) => {
    event.preventDefault();
    setErrorMessages([]);
    setInfoMessage('');

    const cleanId = identifier.trim();
    if (!cleanId) {
      setErrorMessages(['Vui lòng nhập tên đăng nhập hoặc email của tài khoản.']);
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await axios.post('/api/users/forgot-password', {
        identifier: cleanId
      });
      setInfoMessage(
        data?.message ||
          'Nếu tài khoản tồn tại và có email liên kết, mã OTP 6 chữ số đã được gửi tới hộp thư của bạn.'
      );
      setCooldown(Number(data?.cooldownSeconds) || 60);
      setStep(2);
    } catch (err) {
      setErrorMessages(extractErrors(err, 'Không thể gửi mã OTP. Vui lòng thử lại sau.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (cooldown > 0 || submitting) return;
    setErrorMessages([]);
    setSubmitting(true);
    try {
      const { data } = await axios.post('/api/users/forgot-password', {
        identifier: identifier.trim()
      });
      setInfoMessage(
        data?.message || 'Đã gửi lại mã OTP mới tới hộp thư liên kết (hiệu lực 10 phút).'
      );
      setCooldown(Number(data?.cooldownSeconds) || 60);
    } catch (err) {
      setErrorMessages(extractErrors(err, 'Không thể gửi lại mã OTP lúc này.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (event) => {
    event.preventDefault();
    setErrorMessages([]);

    if (!/^\d{6}$/.test(otp.trim())) {
      setErrorMessages(['Mã OTP phải gồm đúng 6 chữ số.']);
      return;
    }

    if (newPassword.trim().length < 6) {
      setErrorMessages(['Mật khẩu mới phải có ít nhất 6 ký tự.']);
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessages(['Mật khẩu xác nhận không khớp.']);
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await axios.post('/api/users/reset-password-otp', {
        identifier: identifier.trim(),
        otp: otp.trim(),
        newPassword
      });
      setInfoMessage(
        data?.message || 'Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới.'
      );
      setStep(3);
    } catch (err) {
      setErrorMessages(extractErrors(err, 'Không thể đặt lại mật khẩu. Vui lòng kiểm tra lại mã OTP.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-12 col-md-6 col-lg-4">
          <div className="card border rounded-1 bg-white">
            <div className="card-body p-4">
              <div className="mb-4">
                <span className="badge text-bg-light border text-secondary rounded-1 mb-2">
                  Khôi phục tài khoản
                </span>
                <h4 className="fw-bold text-dark mb-1">Quên Mật Khẩu</h4>
                <p className="text-secondary small mb-0">
                  {step === 1 && 'Nhập tên đăng nhập hoặc email để nhận mã OTP 6 chữ số'}
                  {step === 2 && 'Nhập mã OTP đã gửi về email và đặt mật khẩu mới'}
                  {step === 3 && 'Mật khẩu của bạn đã được cập nhật thành công'}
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

              {infoMessage && step !== 3 && (
                <div className="alert alert-light rounded-1 border py-2 px-3 small text-dark mb-3">
                  {infoMessage}
                </div>
              )}

              {step === 1 && (
                <form onSubmit={handleRequestOtp}>
                  <div className="mb-3">
                    <label className="form-label small fw-semibold text-secondary">
                      Tên đăng nhập hoặc Email
                    </label>
                    <input
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      className="form-control form-control-sm rounded-1"
                      placeholder="VD: nguyenvanan hoặc an@gmail.com"
                      autoFocus
                    />
                    <div className="form-text" style={{ fontSize: '11px' }}>
                      Mã OTP cũng dùng được nếu tài khoản Google của bạn muốn tạo thêm mật khẩu đăng nhập.
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn btn-dark btn-sm w-100 fw-semibold rounded-1 py-2 mt-1"
                  >
                    {submitting ? 'Đang gửi mã OTP...' : 'Gửi mã OTP qua Email'}
                  </button>
                </form>
              )}

              {step === 2 && (
                <form onSubmit={handleResetPassword}>
                  <div className="mb-3 p-2 border rounded-1 bg-light d-flex justify-content-between align-items-center small">
                    <span className="text-secondary">
                      Tài khoản: <strong className="text-dark">{identifier.trim()}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setStep(1);
                        setErrorMessages([]);
                        setInfoMessage('');
                        setOtp('');
                      }}
                      className="btn btn-link btn-sm p-0 text-secondary text-decoration-none"
                      style={{ fontSize: '12px' }}
                    >
                      Đổi tài khoản
                    </button>
                  </div>

                  <div className="mb-3">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <label className="form-label small fw-semibold text-secondary mb-0">
                        Mã OTP (6 chữ số)
                      </label>
                      <button
                        type="button"
                        disabled={cooldown > 0 || submitting}
                        onClick={handleResendOtp}
                        className="btn btn-link btn-sm p-0 text-dark text-decoration-none"
                        style={{ fontSize: '12px' }}
                      >
                        {cooldown > 0 ? `Gửi lại (${cooldown}s)` : 'Gửi lại mã'}
                      </button>
                    </div>
                    <input
                      required
                      inputMode="numeric"
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      className="form-control form-control-sm rounded-1 font-monospace"
                      placeholder="Nhập 6 chữ số..."
                      autoFocus
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-semibold text-secondary">
                      Mật khẩu mới
                    </label>
                    <input
                      required
                      minLength={6}
                      type="password"
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="form-control form-control-sm rounded-1"
                      placeholder="Tối thiểu 6 ký tự..."
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-semibold text-secondary">
                      Xác nhận mật khẩu mới
                    </label>
                    <input
                      required
                      minLength={6}
                      type="password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="form-control form-control-sm rounded-1"
                      placeholder="Nhập lại mật khẩu mới..."
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn btn-dark btn-sm w-100 fw-semibold rounded-1 py-2 mt-1"
                  >
                    {submitting ? 'Đang cập nhật...' : 'Xác Nhận Đổi Mật Khẩu'}
                  </button>
                </form>
              )}

              {step === 3 && (
                <div>
                  <div className="alert alert-success rounded-1 border py-2 px-3 small mb-3">
                    {infoMessage}
                  </div>
                  <Link
                    href="/auth/signin"
                    className="btn btn-dark btn-sm w-100 fw-semibold rounded-1 py-2"
                  >
                    Quay lại Đăng Nhập
                  </Link>
                </div>
              )}

              {step !== 3 && (
                <div className="mt-4 pt-3 text-center border-top">
                  <Link
                    href="/auth/signin"
                    className="small text-secondary text-decoration-none"
                  >
                    Quay lại màn hình Đăng nhập
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
