import React, { useState, useEffect } from 'react';
import axios from 'axios';

const CATEGORY_META = {
  ANNOUNCEMENT: {
    label: 'Thông báo',
    badgeClass: 'bg-light text-dark border',
  },
  MATERIAL: {
    label: 'Tài liệu học tập',
    badgeClass: 'bg-light text-primary border-primary-subtle',
  },
  ASSIGNMENT: {
    label: 'Bài tập',
    badgeClass: 'bg-light text-warning-emphasis border-warning-subtle',
  },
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
      if (classList.length > 0 && !classId) {
        setClassId(classList[0].classId);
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
      if (a.isPinned !== b.isPinned) {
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
        setError(apiErrors.map((e) => e.message).join('. '));
      } else {
        setError('Không thể lưu bài đăng. Vui lòng kiểm tra lại thông tin.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePin = async (post) => {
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
    }
  };

  const handleDeletePost = async (postId) => {
    const confirmed = window.confirm('Bạn có chắc chắn muốn xóa bài đăng này không?');
    if (!confirmed) return;

    setError('');
    setSuccessMessage('');
    try {
      await axios.delete(`/api/users/teachers/me/posts/${postId}`);
      setPosts((prev) => prev.filter((item) => item.id !== postId));
      setSuccessMessage('Đã xóa bài đăng.');
    } catch (err) {
      setError('Không thể xóa bài đăng này.');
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

  if (loading) {
    return (
      <div className="card border rounded-1 bg-white p-4">
        <div className="text-secondary small">Đang tải danh sách bài đăng...</div>
      </div>
    );
  }

  // CHẾ ĐỘ 2: CHỈ HIỂN THỊ BẢNG SOẠN / CHỈNH SỬA BÀI ĐĂNG
  if (isFormOpen) {
    return (
      <div className="card border rounded-1 bg-white">
        <div className="p-4 border-bottom d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-3">
          <div>
            <h5 className="fw-semibold mb-1" style={{ fontSize: '17px' }}>
              {editingPostId ? 'Chỉnh sửa bài đăng' : 'Soạn bài đăng mới'}
            </h5>
            <div className="text-secondary" style={{ fontSize: '13px' }}>
              Điền đầy đủ thông tin thông báo, tài liệu hoặc bài tập gửi tới học sinh
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={resetForm}
            className="btn btn-outline-dark rounded-1 px-3 py-2"
            style={{ fontSize: '13px' }}
          >
            Quay lại danh sách bài đăng
          </button>
        </div>

        {error && (
          <div className="p-4 pb-0">
            <div className="alert alert-danger rounded-1 py-2 px-3 small mb-0">
              {error}
            </div>
          </div>
        )}

        <form onSubmit={handleFormSubmit} className="p-4">
          <div className="row g-3 mb-4">
            <div className="col-12 col-md-6">
              <label className="form-label small fw-semibold text-dark">
                Lớp nhận bài đăng <span className="text-danger">*</span>
              </label>
              <select
                className="form-select rounded-1"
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
              <label className="form-label small fw-semibold text-dark">
                Phân loại bài đăng
              </label>
              <select
                className="form-select rounded-1"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="ANNOUNCEMENT">Thông báo</option>
                <option value="MATERIAL">Tài liệu học tập</option>
                <option value="ASSIGNMENT">Bài tập</option>
              </select>
            </div>

            <div className="col-12">
              <label className="form-label small fw-semibold text-dark">
                Tiêu đề bài đăng <span className="text-danger">*</span>
              </label>
              <input
                type="text"
                className="form-control rounded-1"
                placeholder="Ví dụ: Đề cương ôn tập kiểm tra giữa kỳ..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className="col-12">
              <label className="form-label small fw-semibold text-dark">
                Nội dung chi tiết <span className="text-danger">*</span>
              </label>
              <textarea
                className="form-control rounded-1"
                rows="6"
                placeholder="Nhập nội dung thông báo, hướng dẫn bài tập hoặc ghi chú tài liệu..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                required
              />
            </div>

            <div className="col-12">
              <label className="form-label small fw-semibold text-dark">
                Liên kết tài liệu đính kèm (Tùy chọn)
              </label>
              <input
                type="url"
                className="form-control rounded-1"
                placeholder="https://drive.google.com/..."
                value={attachmentUrl}
                onChange={(e) => setAttachmentUrl(e.target.value)}
              />
            </div>

            <div className="col-12">
              <div className="form-check">
                <input
                  id="pinPostCheck"
                  type="checkbox"
                  className="form-check-input rounded-1"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                />
                <label htmlFor="pinPostCheck" className="form-check-label small text-dark">
                  Ghim bài đăng này lên đầu danh sách lớp
                </label>
              </div>
            </div>
          </div>

          <div className="d-flex justify-content-end gap-2 pt-3 border-top">
            <button
              type="button"
              disabled={submitting}
              onClick={resetForm}
              className="btn btn-outline-secondary rounded-1 px-4"
              style={{ fontSize: '14px' }}
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn btn-dark rounded-1 px-4"
              style={{ fontSize: '14px' }}
            >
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
  }

  // CHẾ ĐỘ 1: DANH SÁCH BÀI ĐĂNG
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

  return (
    <div className="d-flex flex-column gap-4">
      <div className="card border rounded-1 bg-white">
        <div className="p-4 border-bottom d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-3">
          <div>
            <h5 className="fw-semibold mb-1" style={{ fontSize: '17px' }}>
              Quản lý bài đăng lớp học
            </h5>
            <div className="text-secondary" style={{ fontSize: '13px' }}>
              Đăng thông báo, tài liệu học tập và bài tập gửi tới học sinh từng lớp
            </div>
          </div>

          {classes.length > 0 && (
            <button
              type="button"
              onClick={handleOpenCreateForm}
              className="btn btn-dark rounded-1 px-3 py-2"
              style={{ fontSize: '13px' }}
            >
              Tạo bài đăng mới
            </button>
          )}
        </div>

        <div className="p-3 bg-light d-flex flex-column flex-md-row gap-2">
          <select
            className="form-select rounded-1"
            style={{ fontSize: '14px', maxWidth: '230px' }}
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
            className="form-select rounded-1"
            style={{ fontSize: '14px', maxWidth: '200px' }}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="ALL">Tất cả phân loại</option>
            <option value="ANNOUNCEMENT">Thông báo</option>
            <option value="MATERIAL">Tài liệu học tập</option>
            <option value="ASSIGNMENT">Bài tập</option>
          </select>

          <input
            type="text"
            className="form-control rounded-1"
            style={{ fontSize: '14px' }}
            placeholder="Tìm theo tiêu đề hoặc nội dung bài đăng..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {error && (
        <div className="alert alert-danger rounded-1 py-2 px-3 small mb-0">
          {error}
        </div>
      )}

      {successMessage && (
        <div className="alert alert-success rounded-1 py-2 px-3 small mb-0 d-flex justify-content-between align-items-center">
          <span>{successMessage}</span>
          <button
            type="button"
            className="btn-close"
            style={{ fontSize: '10px' }}
            aria-label="Close"
            onClick={() => setSuccessMessage('')}
          />
        </div>
      )}

      {classes.length === 0 ? (
        <div className="card border rounded-1 bg-white p-4">
          <div className="text-secondary" style={{ fontSize: '14px' }}>
            Bạn chưa được phân công phụ trách lớp học nào nên chưa thể tạo bài đăng.
          </div>
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="card border rounded-1 bg-white p-5 text-center">
          <div className="text-secondary mb-2" style={{ fontSize: '14px' }}>
            Chưa có bài đăng nào phù hợp với điều kiện lọc.
          </div>
          <div>
            <button
              type="button"
              onClick={handleOpenCreateForm}
              className="btn btn-outline-dark btn-sm rounded-1 px-3"
            >
              Tạo bài đăng đầu tiên
            </button>
          </div>
        </div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {filteredPosts.map((post) => {
            const catMeta = CATEGORY_META[post.category] || CATEGORY_META.ANNOUNCEMENT;

            return (
              <div
                key={post.id}
                className={`card rounded-1 bg-white ${
                  post.isPinned ? 'border-dark' : 'border'
                }`}
              >
                <div className="p-4">
                  <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-start gap-2 mb-2">
                    <div className="d-flex flex-wrap align-items-center gap-2">
                      {post.isPinned && (
                        <span className="badge bg-dark text-white rounded-1 fw-medium px-2 py-1">
                          Đã ghim
                        </span>
                      )}
                      <span className={`badge rounded-1 fw-medium px-2 py-1 ${catMeta.badgeClass}`}>
                        {catMeta.label}
                      </span>
                      <span className="badge bg-light text-secondary border rounded-1 fw-medium px-2 py-1">
                        Lớp {post.class?.className} ({post.classId})
                      </span>
                      <span className="text-secondary" style={{ fontSize: '12px' }}>
                        {formatDateTime(post.createdAt)}
                      </span>
                    </div>

                    <div className="d-flex gap-1">
                      <button
                        type="button"
                        onClick={() => handleTogglePin(post)}
                        className="btn btn-outline-secondary btn-sm rounded-1 px-2 py-1"
                        style={{ fontSize: '12px' }}
                      >
                        {post.isPinned ? 'Bỏ ghim' : 'Ghim'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenEditForm(post)}
                        className="btn btn-outline-dark btn-sm rounded-1 px-2 py-1"
                        style={{ fontSize: '12px' }}
                      >
                        Sửa
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePost(post.id)}
                        className="btn btn-outline-danger btn-sm rounded-1 px-2 py-1"
                        style={{ fontSize: '12px' }}
                      >
                        Xóa
                      </button>
                    </div>
                  </div>

                  <h6 className="fw-semibold text-dark mb-2" style={{ fontSize: '16px' }}>
                    {post.title}
                  </h6>

                  <div
                    className="text-dark"
                    style={{ fontSize: '14px', whiteSpace: 'pre-line', lineHeight: '1.6' }}
                  >
                    {post.content}
                  </div>

                  {post.attachmentUrl && (
                    <div className="mt-3 pt-2 border-top" style={{ fontSize: '13px' }}>
                      <span className="text-secondary me-2">Tài liệu đính kèm:</span>
                      <a
                        href={post.attachmentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-dark fw-medium text-decoration-underline"
                      >
                        {post.attachmentUrl}
                      </a>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default TeacherPostsView;