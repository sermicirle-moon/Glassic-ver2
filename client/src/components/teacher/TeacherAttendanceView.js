import React, { useState, useEffect } from 'react';
import axios from 'axios';
import useRequest from '../../hooks/use-request';

const ATTENDANCE_OPTIONS = [
  { value: 'PRESENT', label: 'Có mặt', activeClass: 'btn-dark text-white' },
  { value: 'ABSENT', label: 'Vắng', activeClass: 'btn-danger text-white' },
  { value: 'EXCUSED', label: 'Có phép', activeClass: 'btn-secondary text-white' },
];

const TeacherAttendanceView = () => {
  const [schedules, setSchedules] = useState([]);
  const [loadingSchedules, setLoadingSchedules] = useState(true);
  const [listError, setListError] = useState('');

  // Bộ lọc danh sách buổi học
  const [selectedClassFilter, setSelectedClassFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // State khi mở chi tiết 1 buổi học để điểm danh
  const [activeSchedule, setActiveSchedule] = useState(null);
  const [lessonTopic, setLessonTopic] = useState('');
  const [records, setRecords] = useState([]);
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState('');

  const fetchSchedules = async () => {
    setLoadingSchedules(true);
    setListError('');
    try {
      const { data } = await axios.get('/api/users/teachers/me/schedules');
      setSchedules(data);
    } catch (err) {
      setListError('Không thể tải danh sách lịch học.');
    } finally {
      setLoadingSchedules(false);
    }
  };

  useEffect(() => {
    fetchSchedules();
  }, []);

  const handleOpenSchedule = async (scheduleId) => {
    setLoadingSheet(true);
    setSaveSuccess('');
    setListError('');

    try {
      const { data } = await axios.get(`/api/users/teachers/me/schedules/${scheduleId}/attendance`);
      setActiveSchedule(data.schedule);
      setLessonTopic(data.schedule?.lessonTopic || '');
      setRecords(data.students || []);
    } catch (err) {
      setListError('Không thể tải danh sách học sinh cho buổi học này.');
    } finally {
      setLoadingSheet(false);
    }
  };

  const handleBackToSchedules = () => {
    setActiveSchedule(null);
    setLessonTopic('');
    setRecords([]);
    setSaveSuccess('');
    fetchSchedules();
  };

  const handleStatusChange = (studentId, newStatus) => {
    setSaveSuccess('');
    setRecords((prev) =>
      prev.map((item) =>
        item.studentId === studentId ? { ...item, status: newStatus } : item
      )
    );
  };

  const handleNoteChange = (studentId, newNote) => {
    setSaveSuccess('');
    setRecords((prev) =>
      prev.map((item) =>
        item.studentId === studentId ? { ...item, notes: newNote } : item
      )
    );
  };

  const handleMarkAllPresent = () => {
    setSaveSuccess('');
    setRecords((prev) =>
      prev.map((item) => ({ ...item, status: 'PRESENT' }))
    );
  };

  const {
    doRequest: submitAttendance,
    errors: submitErrors,
    loading: savingAttendance,
  } = useRequest({
    url: activeSchedule
      ? `/api/users/teachers/me/schedules/${activeSchedule.scheduleId}/attendance`
      : '',
    method: 'post',
    body: {
      lessonTopic,
      records: records.map((r) => ({
        studentId: r.studentId,
        status: r.status,
        notes: r.notes,
      })),
    },
    onSuccess: (data) => {
      setActiveSchedule((prev) =>
        prev
          ? {
              ...prev,
              isConfirmed: true,
              lessonTopic: data?.lessonTopic !== undefined ? data.lessonTopic : lessonTopic,
            }
          : prev
      );
      setSaveSuccess('Đã xác nhận và lưu nội dung buổi học cùng dữ liệu điểm danh thành công.');
    },
  });

  const handleConfirmSubmit = async (e) => {
    e.preventDefault();
    setSaveSuccess('');
    await submitAttendance();
  };

  const formatDate = (isoString) => {
    if (!isoString) return '—';
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '—';
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  };

  const formatTimeRange = (startIso, endIso) => {
    if (!startIso || !endIso) return '—';
    const start = new Date(startIso);
    const end = new Date(endIso);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return '—';
    const fmt = (dt) =>
      `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
    return `${fmt(start)} – ${fmt(end)}`;
  };

  // CHẾ ĐỘ 2: PHIẾU ĐIỂM DANH CHI TIẾT CHO 1 BUỔI HỌC
  if (activeSchedule) {
    const presentCount = records.filter((r) => r.status === 'PRESENT').length;
    const absentCount = records.filter((r) => r.status === 'ABSENT').length;
    const excusedCount = records.filter((r) => r.status === 'EXCUSED').length;

    return (
      <div className="card border rounded-1 bg-white">
        {/* Header buổi học */}
        <div className="p-4 border-bottom d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
          <div>
            <div className="d-flex align-items-center gap-2 mb-1">
              <h5 className="fw-semibold mb-0" style={{ fontSize: '17px' }}>
                Điểm danh lớp {activeSchedule.className}
              </h5>
              <span
                className={`badge rounded-1 border fw-medium ${
                  activeSchedule.isConfirmed
                    ? 'bg-light text-success border-success-subtle'
                    : 'bg-light text-secondary'
                }`}
              >
                {activeSchedule.isConfirmed ? 'Đã xác nhận' : 'Chưa điểm danh'}
              </span>
            </div>
            <div className="text-secondary" style={{ fontSize: '13px' }}>
              Ngày học: {formatDate(activeSchedule.startTime)} · Ca học:{' '}
              {formatTimeRange(activeSchedule.startTime, activeSchedule.endTime)} · Phòng:{' '}
              {activeSchedule.room || 'Chưa xếp phòng'}
              {activeSchedule.lessonTopic ? ` · Nội dung: ${activeSchedule.lessonTopic}` : ''}
            </div>
          </div>

          <button
            type="button"
            onClick={handleBackToSchedules}
            className="btn btn-outline-dark rounded-1 px-3 py-2"
            style={{ fontSize: '13px' }}
          >
            Quay lại danh sách buổi học
          </button>
        </div>

        {/* Thanh thống kê nhanh & thao tác hàng loạt */}
        <div className="p-3 border-bottom bg-light d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
          <div className="d-flex flex-wrap gap-3" style={{ fontSize: '13px' }}>
            <span>
              Tổng sĩ số: <strong className="text-dark">{records.length}</strong>
            </span>
            <span className="text-secondary">|</span>
            <span>
              Có mặt: <strong className="text-success">{presentCount}</strong>
            </span>
            <span>
              Vắng: <strong className="text-danger">{absentCount}</strong>
            </span>
            <span>
              Có phép: <strong className="text-dark">{excusedCount}</strong>
            </span>
          </div>

          <button
            type="button"
            onClick={handleMarkAllPresent}
            className="btn btn-outline-secondary btn-sm rounded-1 px-3"
          >
            Đánh dấu tất cả có mặt
          </button>
        </div>

        <form onSubmit={handleConfirmSubmit}>
          {/* Ô nhập / cập nhật Nội dung buổi học */}
          <div className="p-3 px-4 border-bottom bg-white">
            <label
              htmlFor="lesson-topic-input"
              className="form-label fw-semibold text-dark mb-1"
              style={{ fontSize: '13px' }}
            >
              Nội dung buổi học
            </label>
            <input
              id="lesson-topic-input"
              type="text"
              className="form-control form-control-sm rounded-1"
              placeholder="Nhập nội dung / chủ đề bài giảng của buổi học này..."
              value={lessonTopic}
              onChange={(e) => {
                setSaveSuccess('');
                setLessonTopic(e.target.value);
              }}
            />
          </div>

          {saveSuccess && (
            <div className="p-3 pb-0">
              <div className="alert alert-success rounded-1 py-2 px-3 small mb-0">
                {saveSuccess}
              </div>
            </div>
          )}

          {submitErrors && <div className="p-3 pb-0">{submitErrors}</div>}

          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0" style={{ fontSize: '14px' }}>
              <thead className="table-light">
                <tr>
                  <th className="ps-4" style={{ width: '60px' }}>STT</th>
                  <th style={{ width: '130px' }}>Mã học sinh</th>
                  <th>Họ và tên</th>
                  <th style={{ width: '270px' }}>Trạng thái điểm danh</th>
                  <th className="pe-4">Ghi chú</th>
                </tr>
              </thead>
              <tbody>
                {records.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="text-center text-secondary py-4">
                      Lớp hiện chưa có học sinh nào đang theo học.
                    </td>
                  </tr>
                ) : (
                  records.map((student, index) => (
                    <tr key={student.studentId}>
                      <td className="ps-4 text-secondary">{index + 1}</td>
                      <td className="fw-medium">{student.studentId}</td>
                      <td className="fw-semibold text-dark">{student.studentName}</td>
                      <td>
                        <div className="d-flex gap-1">
                          {ATTENDANCE_OPTIONS.map((opt) => {
                            const isSelected = student.status === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => handleStatusChange(student.studentId, opt.value)}
                                className={`btn btn-sm rounded-1 px-2 py-1 ${
                                  isSelected
                                    ? opt.activeClass
                                    : 'btn-outline-secondary bg-white text-dark'
                                }`}
                                style={{ fontSize: '12px', minWidth: '72px' }}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="pe-4">
                        <input
                          type="text"
                          className="form-control form-control-sm rounded-1"
                          placeholder="Lý do vắng hoặc ghi chú..."
                          value={student.notes}
                          onChange={(e) => handleNoteChange(student.studentId, e.target.value)}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {records.length > 0 && (
            <div className="p-4 border-top d-flex justify-content-end gap-2 bg-light">
              <button
                type="button"
                onClick={handleBackToSchedules}
                disabled={savingAttendance}
                className="btn btn-outline-secondary rounded-1 px-4"
                style={{ fontSize: '14px' }}
              >
                Đóng
              </button>
              <button
                type="submit"
                disabled={savingAttendance}
                className="btn btn-dark rounded-1 px-4"
                style={{ fontSize: '14px' }}
              >
                {savingAttendance ? 'Đang lưu...' : 'Xác nhận điểm danh'}
              </button>
            </div>
          )}
        </form>
      </div>
    );
  }

  // CHẾ ĐỘ 1: DANH SÁCH BUỔI HỌC CẦN ĐIỂM DANH
  const uniqueClasses = Array.from(
    new Map(
      schedules.map((s) => [s.class.classId, s.class])
    ).values()
  );

  const filteredSchedules = schedules.filter((sch) => {
    const matchClass =
      selectedClassFilter === 'ALL' || sch.class.classId === selectedClassFilter;
    const isConfirmed = (sch._count?.attendances ?? 0) > 0;
    const matchStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'CONFIRMED' && isConfirmed) ||
      (statusFilter === 'PENDING' && !isConfirmed);
    return matchClass && matchStatus;
  });

  if (loadingSchedules) {
    return (
      <div className="card border rounded-1 bg-white p-4">
        <div className="text-secondary small">Đang tải danh sách buổi học...</div>
      </div>
    );
  }

  return (
    <div className="card border rounded-1 bg-white">
      <div className="p-4 border-bottom d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3">
        <div>
          <h5 className="fw-semibold mb-1" style={{ fontSize: '17px' }}>
            Điểm danh lớp học
          </h5>
          <div className="text-secondary" style={{ fontSize: '13px' }}>
            Chọn buổi học theo lịch giảng dạy để thực hiện điểm danh và xác nhận chuyên cần
          </div>
        </div>

        {/* Bộ lọc lớp và trạng thái */}
        <div className="d-flex flex-column flex-sm-row gap-2">
          <select
            className="form-select rounded-1"
            style={{ fontSize: '14px', minWidth: '180px' }}
            value={selectedClassFilter}
            onChange={(e) => setSelectedClassFilter(e.target.value)}
          >
            <option value="ALL">Tất cả các lớp</option>
            {uniqueClasses.map((cls) => (
              <option key={cls.classId} value={cls.classId}>
                {cls.className} ({cls.classId})
              </option>
            ))}
          </select>

          <select
            className="form-select rounded-1"
            style={{ fontSize: '14px', minWidth: '170px' }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="PENDING">Chưa điểm danh</option>
            <option value="CONFIRMED">Đã điểm danh</option>
          </select>
        </div>
      </div>

      {listError && (
        <div className="p-3 pb-0">
          <div className="alert alert-danger rounded-1 py-2 px-3 small mb-0">
            {listError}
          </div>
        </div>
      )}

      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0" style={{ fontSize: '14px' }}>
          <thead className="table-light">
            <tr>
              <th className="ps-4" style={{ width: '60px' }}>STT</th>
              <th>Ngày học</th>
              <th>Ca học</th>
              <th>Lớp học</th>
              <th>Nội dung bài học</th>
              <th>Phòng</th>
              <th>Trạng thái</th>
              <th className="text-end pe-4">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {filteredSchedules.length === 0 ? (
              <tr>
                <td colSpan="8" className="text-center text-secondary py-4">
                  Chưa có buổi học nào phù hợp.
                </td>
              </tr>
            ) : (
              filteredSchedules.map((sch, index) => {
                const recordedCount = sch._count?.attendances ?? 0;
                const totalStudents = sch.class?._count?.enrollments ?? 0;
                const isConfirmed = recordedCount > 0;

                return (
                  <tr key={sch.scheduleId}>
                    <td className="ps-4 text-secondary">{index + 1}</td>
                    <td className="fw-medium">{formatDate(sch.startTime)}</td>
                    <td>{formatTimeRange(sch.startTime, sch.endTime)}</td>
                    <td className="fw-semibold text-dark">
                      {sch.class?.className} ({sch.class?.classId})
                    </td>
                    <td>{sch.lessonTopic || '—'}</td>
                    <td>{sch.room || '—'}</td>
                    <td>
                      <span
                        className={`badge rounded-1 border fw-medium px-2 py-1 ${
                          isConfirmed
                            ? 'bg-light text-success border-success-subtle'
                            : 'bg-light text-secondary'
                        }`}
                      >
                        {isConfirmed
                          ? `Đã điểm danh (${recordedCount}/${totalStudents})`
                          : 'Chưa điểm danh'}
                      </span>
                    </td>
                    <td className="text-end pe-4">
                      <button
                        type="button"
                        disabled={loadingSheet}
                        onClick={() => handleOpenSchedule(sch.scheduleId)}
                        className={`btn btn-sm rounded-1 px-3 ${
                          isConfirmed ? 'btn-outline-dark' : 'btn-dark'
                        }`}
                      >
                        {isConfirmed ? 'Xem / Sửa' : 'Điểm danh'}
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default TeacherAttendanceView;