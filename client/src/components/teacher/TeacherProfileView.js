import React, { useState, useEffect } from 'react';
import axios from 'axios';
import useRequest from '../../hooks/use-request';

const TeacherProfileView = ({ currentUser }) => {
  const [profile, setProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(true);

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

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const { data } = await axios.get('/api/users/teachers/me');
        setProfile(data);
        syncFormWithProfile(data);
      } catch (err) {
        console.error('Lỗi tải hồ sơ giảng viên:', err);
      } finally {
        setLoadingProfile(false);
      }
    };

    fetchProfile();
  }, []);

  const syncFormWithProfile = (data) => {
    setTeacherName(data?.teacherName || '');
    setEmail(data?.email || '');
    setPhoneNumber(data?.phoneNumber || '');
    setGender(data?.gender || '');
    setDateOfBirth(data?.dateOfBirth ? String(data.dateOfBirth).slice(0, 10) : '');
    setAddress(data?.address || '');
  };

  const formatDisplayDate = (rawDate) => {
    if (!rawDate) return null;
    const isoPart = String(rawDate).slice(0, 10);
    const parts = isoPart.split('-');
    if (parts.length !== 3) return rawDate;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  };

  // Mở form Sửa thông tin
  const handleEnterEditMode = () => {
    syncFormWithProfile(profile);
    setStatusMessage('');
    setMode('edit');
  };

  // Mở form Đổi mật khẩu
  const handleEnterPasswordMode = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordErrorLocal('');
    setStatusMessage('');
    setMode('password');
  };

  // Hủy thao tác, quay về màn hình xem
  const handleCancel = () => {
    syncFormWithProfile(profile);
    setPasswordErrorLocal('');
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
      return <span className="text-secondary fst-italic">Chưa cập nhật</span>;
    }
    return <span className="text-dark fw-medium">{val}</span>;
  };

  if (loadingProfile) {
    return (
      <div className="card border rounded-1 bg-white p-4">
        <div className="text-secondary small">Đang tải thông tin hồ sơ...</div>
      </div>
    );
  }

  return (
    <div className="card border rounded-1 bg-white">
      {/* Thanh tiêu đề & Nút điều hướng chức năng */}
      <div className="p-4 border-bottom d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-3">
        <div>
          <h5 className="fw-semibold mb-1" style={{ fontSize: '17px' }}>
            {mode === 'view' && 'Hồ sơ cá nhân'}
            {mode === 'edit' && 'Cập nhật thông tin cá nhân'}
            {mode === 'password' && 'Đổi mật khẩu tài khoản'}
          </h5>
          <div className="text-secondary" style={{ fontSize: '13px' }}>
            {mode === 'view' && 'Quản lý thông tin định danh, liên hệ và bảo mật tài khoản giảng viên'}
            {mode === 'edit' && 'Chỉnh sửa thông tin liên hệ cá nhân của bạn'}
            {mode === 'password' && 'Nhập mật khẩu hiện tại và thiết lập mật khẩu mới'}
          </div>
        </div>

        {mode === 'view' && (
          <div className="d-flex gap-2">
            <button
              type="button"
              onClick={handleEnterEditMode}
              className="btn btn-dark rounded-1 px-3 py-2"
              style={{ fontSize: '13px' }}
            >
              Sửa thông tin
            </button>
            <button
              type="button"
              onClick={handleEnterPasswordMode}
              className="btn btn-outline-dark rounded-1 px-3 py-2"
              style={{ fontSize: '13px' }}
            >
              Đổi mật khẩu
            </button>
          </div>
        )}
      </div>

      {/* Nội dung thay đổi theo mode */}
      <div className="p-4">
        {/* Thông báo thành công khi vừa lưu xong */}
        {mode === 'view' && statusMessage && (
          <div className="alert alert-success rounded-1 py-2 px-3 mb-4 d-flex justify-content-between align-items-center small">
            <span>{statusMessage}</span>
            <button
              type="button"
              className="btn-close"
              style={{ fontSize: '10px' }}
              aria-label="Close"
              onClick={() => setStatusMessage('')}
            />
          </div>
        )}

        {/* TRẠNG THÁI 1: HIỂN THỊ THÔNG TIN (READ-ONLY) */}
        {mode === 'view' && (
          <div className="d-flex flex-column gap-4">
            {/* Nhóm 1: Thông tin định danh */}
            <div>
              <div
                className="text-uppercase text-secondary fw-semibold mb-3 pb-2 border-bottom"
                style={{ fontSize: '11px', letterSpacing: '0.75px' }}
              >
                Thông tin tài khoản
              </div>
              <div className="row g-3" style={{ fontSize: '14px' }}>
                <div className="col-12 col-md-4">
                  <div className="text-secondary small mb-1">Mã giảng viên</div>
                  <div className="fw-semibold text-dark">{profile?.teacherId || '—'}</div>
                </div>
                <div className="col-12 col-md-4">
                  <div className="text-secondary small mb-1">Tên đăng nhập</div>
                  <div className="fw-semibold text-dark">
                    {currentUser?.username || profile?.username || '—'}
                  </div>
                </div>
                <div className="col-12 col-md-4">
                  <div className="text-secondary small mb-1">Vai trò hệ thống</div>
                  <div>
                    <span className="badge bg-light text-dark border rounded-1 fw-medium px-2 py-1">
                      Giảng viên
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Nhóm 2: Thông tin cá nhân & Liên hệ */}
            <div>
              <div
                className="text-uppercase text-secondary fw-semibold mb-3 pb-2 border-bottom"
                style={{ fontSize: '11px', letterSpacing: '0.75px' }}
              >
                Thông tin cá nhân & Liên hệ
              </div>
              <div className="row g-4" style={{ fontSize: '14px' }}>
                <div className="col-12 col-md-4">
                  <div className="text-secondary small mb-1">Họ và tên</div>
                  <div>{renderValue(profile?.teacherName)}</div>
                </div>
                <div className="col-12 col-md-4">
                  <div className="text-secondary small mb-1">Giới tính</div>
                  <div>{renderValue(profile?.gender)}</div>
                </div>
                <div className="col-12 col-md-4">
                  <div className="text-secondary small mb-1">Ngày sinh</div>
                  <div>{renderValue(formatDisplayDate(profile?.dateOfBirth))}</div>
                </div>
                <div className="col-12 col-md-4">
                  <div className="text-secondary small mb-1">Số điện thoại</div>
                  <div>{renderValue(profile?.phoneNumber)}</div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="text-secondary small mb-1">Email</div>
                  <div>{renderValue(profile?.email)}</div>
                </div>
                <div className="col-12">
                  <div className="text-secondary small mb-1">Địa chỉ liên hệ</div>
                  <div>{renderValue(profile?.address)}</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TRẠNG THÁI 2: BIỂU MẪU SỬA THÔNG TIN */}
        {mode === 'edit' && (
          <form onSubmit={handleProfileSubmit}>
            <div className="row g-3 mb-4">
              <div className="col-12 col-md-6">
                <label className="form-label small fw-semibold text-secondary">
                  Mã giảng viên (Không thể thay đổi)
                </label>
                <input
                  type="text"
                  className="form-control rounded-1 bg-light text-secondary"
                  value={profile?.teacherId || ''}
                  disabled
                />
              </div>

              <div className="col-12 col-md-6">
                <label className="form-label small fw-semibold text-secondary">
                  Tên đăng nhập (Không thể thay đổi)
                </label>
                <input
                  type="text"
                  className="form-control rounded-1 bg-light text-secondary"
                  value={currentUser?.username || profile?.username || ''}
                  disabled
                />
              </div>

              <div className="col-12 col-md-6">
                <label className="form-label small fw-semibold text-dark">
                  Họ và tên <span className="text-danger">*</span>
                </label>
                <input
                  type="text"
                  className="form-control rounded-1"
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  required
                />
              </div>

              <div className="col-12 col-md-6">
                <label className="form-label small fw-semibold text-dark">
                  Email
                </label>
                <input
                  type="email"
                  className="form-control rounded-1"
                  placeholder="example@glassic.dev"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="col-12 col-md-4">
                <label className="form-label small fw-semibold text-dark">
                  Số điện thoại
                </label>
                <input
                  type="text"
                  className="form-control rounded-1"
                  placeholder="09xxxxxxxx"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                />
              </div>

              <div className="col-12 col-md-4">
                <label className="form-label small fw-semibold text-dark">
                  Giới tính
                </label>
                <select
                  className="form-select rounded-1"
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
                <label className="form-label small fw-semibold text-dark">
                  Ngày sinh
                </label>
                <input
                  type="date"
                  className="form-control rounded-1"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                />
              </div>

              <div className="col-12">
                <label className="form-label small fw-semibold text-dark">
                  Địa chỉ
                </label>
                <input
                  type="text"
                  className="form-control rounded-1"
                  placeholder="Nhập địa chỉ liên hệ"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>
            </div>

            {profileErrors}

            <div className="d-flex gap-2 pt-2 border-top">
              <button
                type="submit"
                disabled={updatingProfile}
                className="btn btn-dark rounded-1 px-4"
                style={{ fontSize: '14px' }}
              >
                {updatingProfile ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
              <button
                type="button"
                disabled={updatingProfile}
                onClick={handleCancel}
                className="btn btn-outline-secondary rounded-1 px-4"
                style={{ fontSize: '14px' }}
              >
                Hủy
              </button>
            </div>
          </form>
        )}

        {/* TRẠNG THÁI 3: BIỂU MẪU ĐỔI MẬT KHẨU */}
        {mode === 'password' && (
          <form onSubmit={handlePasswordSubmit}>
            <div className="row g-3 mb-4" style={{ maxWidth: '540px' }}>
              <div className="col-12">
                <label className="form-label small fw-semibold text-dark">
                  Mật khẩu hiện tại <span className="text-danger">*</span>
                </label>
                <input
                  type="password"
                  className="form-control rounded-1"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>

              <div className="col-12">
                <label className="form-label small fw-semibold text-dark">
                  Mật khẩu mới (tối thiểu 6 ký tự) <span className="text-danger">*</span>
                </label>
                <input
                  type="password"
                  className="form-control rounded-1"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>

              <div className="col-12">
                <label className="form-label small fw-semibold text-dark">
                  Xác nhận mật khẩu mới <span className="text-danger">*</span>
                </label>
                <input
                  type="password"
                  className="form-control rounded-1"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            {passwordErrorLocal && (
              <div className="alert alert-danger rounded-1 py-2 px-3 small">
                {passwordErrorLocal}
              </div>
            )}
            {passwordErrors}

            <div className="d-flex gap-2 pt-2 border-top">
              <button
                type="submit"
                disabled={updatingPassword}
                className="btn btn-dark rounded-1 px-4"
                style={{ fontSize: '14px' }}
              >
                {updatingPassword ? 'Đang cập nhật...' : 'Xác nhận đổi mật khẩu'}
              </button>
              <button
                type="button"
                disabled={updatingPassword}
                onClick={handleCancel}
                className="btn btn-outline-secondary rounded-1 px-4"
                style={{ fontSize: '14px' }}
              >
                Hủy
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default TeacherProfileView;