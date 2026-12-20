import React, { useState, useEffect } from 'react';
import axios from 'axios';

const CATEGORY_META = {
  ANNOUNCEMENT: { label: 'Thông báo', className: 'bg-light text-dark border' },
  MATERIAL: { label: 'Tài liệu', className: 'bg-light text-primary border-primary-subtle' },
  ASSIGNMENT: { label: 'Bài tập', className: 'bg-light text-danger border-danger-subtle' },
};

const StudentClassView = ({ activeClass, currentStudentId }) => {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const [posts, setPosts] = useState([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [expandedPosts, setExpandedPosts] = useState({});

  useEffect(() => {
    const fetchClassData = async () => {
      if (!activeClass?.classId) {
        setLoading(false);
        setLoadingPosts(false);
        return;
      }
      setLoading(true);
      setLoadingPosts(true);

      const [studentsRes, postsRes] = await Promise.allSettled([
        axios.get(`/api/users/classes/${activeClass.classId}/students?status=ACTIVE`),
        axios.get(`/api/users/students/me/classes/${activeClass.classId}/posts`),
      ]);

      if (studentsRes.status === 'fulfilled') {
        setStudents(studentsRes.value.data || []);
      } else {
        console.error('Lỗi khi tải danh sách bạn học:', studentsRes.reason);
      }
      setLoading(false);

      if (postsRes.status === 'fulfilled') {
        setPosts(postsRes.value.data || []);
      } else {
        console.error('Lỗi khi tải bài đăng lớp học:', postsRes.reason);
      }
      setLoadingPosts(false);
    };

    fetchClassData();
  }, [activeClass?.classId]);

  const recordPostClick = (postId, actionType = 'VIEW') => {
    axios
      .post(`/api/users/posts/${postId}/click`, { actionType })
      .catch(() => {
        // Bỏ qua lỗi ghi nhận ngầm để không ảnh hưởng trải nghiệm học sinh
      });
  };

  const handleTogglePost = (postId) => {
    setExpandedPosts((prev) => {
      const nextOpen = !prev[postId];
      if (nextOpen) {
        recordPostClick(postId, 'VIEW');
      }
      return { ...prev, [postId]: nextOpen };
    });
  };

  if (!activeClass) {
    return (
      <div className="card border rounded-1 p-4 bg-white text-center">
        <div className="text-secondary small mb-2">Thông tin lớp học</div>
        <h5 className="fw-bold text-dark">Bạn chưa tham gia lớp học nào</h5>
        <p className="text-muted small mb-0">
          Vui lòng đợi nhà trường xếp lớp hoặc liên hệ quản trị viên để cập nhật danh sách.
        </p>
      </div>
    );
  }

  const filteredStudents = students.filter((s) => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return true;
    const name = (s.studentName || '').toLowerCase();
    const id = (s.studentId || '').toLowerCase();
    return name.includes(term) || id.includes(term);
  });

  const teacher = activeClass.homeroomTeacher;

  return (
    <div className="d-flex flex-column gap-3">
      {/* Thẻ Thông tin Lớp học & Giáo viên chủ nhiệm */}
      <div className="card border rounded-1 p-3 bg-white">
        <div className="row g-3 align-items-center">
          <div className="col-12 col-md-6 border-end-md">
            <div className="text-secondary small fw-semibold text-uppercase" style={{ fontSize: '11px', letterSpacing: '0.5px' }}>
              THÔNG TIN LỚP HỌC
            </div>
            <h4 className="fw-bold text-dark mb-1 mt-1">
              Lớp {activeClass.className} <span className="badge text-bg-light border text-secondary fw-normal fs-6">{activeClass.grade}</span>
            </h4>
            <div className="small text-secondary">
              Mã lớp: <code>{activeClass.classId}</code> | Sĩ số hiện tại: <strong>{students.length} / {activeClass.maxStudents}</strong> học sinh
            </div>
          </div>

          <div className="col-12 col-md-6">
            <div className="text-secondary small fw-semibold text-uppercase" style={{ fontSize: '11px', letterSpacing: '0.5px' }}>
              GIÁO VIÊN CHỦ NHIỆM (GVCN)
            </div>
            {teacher ? (
              <div className="mt-1">
                <div className="fw-bold text-dark" style={{ fontSize: '15px' }}>
                  {teacher.teacherName}
                </div>
                <div className="small text-secondary mt-1" style={{ fontSize: '12px' }}>
                  Email: <a href={`mailto:${teacher.email}`} className="text-decoration-none text-dark">{teacher.email}</a>
                  {teacher.phoneNumber && (
                    <> | SĐT: <a href={`tel:${teacher.phoneNumber}`} className="text-decoration-none text-dark">{teacher.phoneNumber}</a></>
                  )}
                </div>
              </div>
            ) : (
              <div className="text-muted small mt-1">Lớp hiện chưa có giáo viên chủ nhiệm.</div>
            )}
          </div>
        </div>
      </div>

      {/* Bảng tin & Tài liệu học tập của lớp (tự động ghi nhận click) */}
      <div className="card border rounded-1 bg-white">
        <div className="p-3 border-bottom d-flex justify-content-between align-items-center">
          <div>
            <h6 className="fw-bold text-dark mb-0" style={{ fontSize: '14px' }}>
              Bảng Tin & Học Liệu Lớp Học ({posts.length})
            </h6>
            <small className="text-secondary" style={{ fontSize: '12px' }}>
              Thông báo, tài liệu bài giảng và bài tập từ giáo viên phụ trách
            </small>
          </div>
        </div>

        <div className="p-3">
          {loadingPosts ? (
            <div className="text-center py-3 text-muted small">Đang tải bảng tin lớp học...</div>
          ) : posts.length === 0 ? (
            <div className="text-center py-3 text-muted small">
              Giáo viên chưa đăng thông báo hoặc tài liệu nào cho lớp này.
            </div>
          ) : (
            <div className="d-flex flex-column gap-2">
              {posts.map((post) => {
                const cat = CATEGORY_META[post.category] || CATEGORY_META.ANNOUNCEMENT;
                const isOpen = Boolean(expandedPosts[post.id]);
                const createdStr = post.createdAt
                  ? new Date(post.createdAt).toLocaleDateString('vi-VN')
                  : '';

                return (
                  <div key={post.id} className="border rounded-1 p-3 bg-light">
                    <div className="d-flex flex-wrap justify-content-between align-items-start gap-2">
                      <div>
                        <div className="d-flex align-items-center gap-2 mb-1">
                          {post.isPinned && (
                            <span className="badge rounded-1 bg-dark text-white" style={{ fontSize: '10px' }}>
                              Ghim
                            </span>
                          )}
                          <span className={`badge rounded-1 border fw-medium ${cat.className}`} style={{ fontSize: '11px' }}>
                            {cat.label}
                          </span>
                          <span className="text-secondary" style={{ fontSize: '12px' }}>
                            {post.teacher?.teacherName || 'Giáo viên'} • {createdStr}
                          </span>
                        </div>
                        <div className="fw-semibold text-dark" style={{ fontSize: '14px' }}>
                          {post.title}
                        </div>
                      </div>

                      <button
                        type="button"
                        className="btn btn-sm btn-outline-dark rounded-1"
                        style={{ fontSize: '12px' }}
                        onClick={() => handleTogglePost(post.id)}
                      >
                        {isOpen ? 'Thu gọn' : 'Xem nội dung'}
                      </button>
                    </div>

                    {isOpen && (
                      <div className="mt-2 pt-2 border-top bg-white p-3 rounded-1" style={{ fontSize: '13.5px' }}>
                        <div style={{ whiteSpace: 'pre-line' }} className="text-dark">
                          {post.content}
                        </div>

                        {post.attachmentUrl && (
                          <div className="mt-2 pt-2 border-top">
                            <a
                              href={post.attachmentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn btn-sm btn-dark rounded-1"
                              style={{ fontSize: '12px' }}
                              onClick={() => recordPostClick(post.id, 'DOWNLOAD')}
                            >
                              Mở / Tải tài liệu đính kèm
                            </a>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Danh sách bạn học trong lớp */}
      <div className="card border rounded-1 bg-white">
        <div className="p-3 border-bottom d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div>
            <h6 className="fw-bold text-dark mb-0" style={{ fontSize: '14px' }}>
              Danh Sách Học Sinh Trong Lớp ({filteredStudents.length})
            </h6>
            <small className="text-secondary" style={{ fontSize: '12px' }}>
              Bạn bè và các bạn cùng lớp học của bạn
            </small>
          </div>

          <div style={{ maxWidth: '260px', width: '100%' }}>
            <input
              type="text"
              className="form-control form-control-sm rounded-1"
              placeholder="Tìm theo tên hoặc mã HS..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ fontSize: '13px' }}
            />
          </div>
        </div>

        <div className="table-responsive">
          <table className="table table-sm table-hover align-middle mb-0" style={{ fontSize: '13px' }}>
            <thead className="table-light">
              <tr className="text-secondary" style={{ fontSize: '11.5px' }}>
                <th className="py-2 ps-3" style={{ width: '60px' }}>STT</th>
                <th className="py-2">MÃ HỌC SINH</th>
                <th className="py-2">HỌ VÀ TÊN</th>
                <th className="py-2">GIỚI TÍNH</th>
                <th className="py-2">NGÀY SINH</th>
                <th className="py-2 text-end pe-3">TRẠNG THÁI</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" className="text-center py-4 text-muted">
                    Đang tải danh sách học sinh...
                  </td>
                </tr>
              ) : filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan="6" className="text-center py-4 text-muted">
                    {searchTerm ? 'Không tìm thấy học sinh phù hợp.' : 'Chưa có học sinh nào trong lớp.'}
                  </td>
                </tr>
              ) : (
                filteredStudents.map((s, idx) => {
                  const isCurrent = s.studentId === currentStudentId;
                  return (
                    <tr key={s.studentId} className={isCurrent ? 'table-light fw-semibold' : ''}>
                      <td className="ps-3 text-secondary">{idx + 1}</td>
                      <td>
                        <code className="text-dark bg-light px-1 border rounded-1">
                          {s.studentId}
                        </code>
                      </td>
                      <td className="text-dark">
                        {s.studentName}
                        {isCurrent && (
                          <span className="badge text-bg-dark rounded-1 ms-2" style={{ fontSize: '10px' }}>
                            Bạn
                          </span>
                        )}
                      </td>
                      <td className="text-secondary">{s.gender || '—'}</td>
                      <td className="text-secondary">{s.dateOfBirth || '—'}</td>
                      <td className="text-end pe-3">
                        <span className="badge text-bg-light border text-success rounded-1">
                          ● Đang học
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default StudentClassView;