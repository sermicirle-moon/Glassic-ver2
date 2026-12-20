import React, { useState, useEffect } from 'react';
import axios from 'axios';

const CATEGORY_META = {
  ANNOUNCEMENT: { label: 'Thông báo', cls: 'text-bg-primary', icon: '📢' },
  MATERIAL: { label: 'Tài liệu', cls: 'text-bg-info', icon: '📚' },
  ASSIGNMENT: { label: 'Bài tập', cls: 'text-bg-warning', icon: '📝' },
};

const isSafeUrl = (url) => {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const formatDateTime = (dStr) => {
  if (!dStr) return '';
  return new Date(dStr).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const StudentPostsView = ({ activeClass, activeClasses = [] }) => {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedClassFilter, setSelectedClassFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedPosts, setExpandedPosts] = useState({});
  const [viewedPosts, setViewedPosts] = useState({});

  const fetchPosts = async () => {
    try {
      setLoading(true);
      setError(null);
      const params = {};
      if (selectedClassFilter !== 'ALL') params.classId = selectedClassFilter;
      if (selectedCategory !== 'ALL') params.category = selectedCategory;
      const res = await axios.get('/api/users/students/me/posts', { params });
      setPosts(res.data || []);
    } catch (err) {
      console.error('Lỗi tải bài đăng lớp học:', err);
      setError('Không thể tải thông báo và tài liệu lớp học.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPosts();
  }, [selectedClassFilter, selectedCategory]);

  // Ghi nhận lượt tương tác VIEW / DOWNLOAD để đồng bộ sang Báo cáo thống kê của giáo viên
  const recordPostClick = async (postId, actionType = 'VIEW') => {
    try {
      await axios.post(`/api/users/posts/${postId}/click`, { actionType });
    } catch {
      // Không chặn trải nghiệm người dùng nếu ghi nhận thống kê lỗi tạm thời
    }
  };

  const handleTogglePost = (postId) => {
    const willOpen = !expandedPosts[postId];
    setExpandedPosts((prev) => ({ ...prev, [postId]: willOpen }));
    if (willOpen) {
      setViewedPosts((prev) => ({ ...prev, [postId]: true }));
      recordPostClick(postId, 'VIEW');
    }
  };

  const filteredPosts = posts.filter((post) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      (post.title || '').toLowerCase().includes(q) ||
      (post.content || '').toLowerCase().includes(q) ||
      (post.teacher?.teacherName || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="d-flex flex-column gap-3">
      {/* Header & Bộ lọc */}
      <div className="card border rounded-1 p-3 bg-white">
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2 mb-3">
          <div>
            <h5 className="fw-bold text-dark mb-0">Thông Báo, Tài Liệu & Bài Tập</h5>
            <small className="text-secondary">
              Cập nhật các bài đăng mới nhất từ giảng viên (lượt xem & tải tài liệu được đồng bộ sang thống kê lớp)
            </small>
          </div>
          <button
            type="button"
            onClick={fetchPosts}
            className="btn btn-outline-secondary btn-sm rounded-1 px-3"
            style={{ fontSize: '12px' }}
          >
            Làm mới
          </button>
        </div>

        <div className="row g-2 align-items-center">
          <div className="col-12 col-md-5">
            <div className="btn-group btn-group-sm w-100" role="group">
              {[
                { id: 'ALL', label: 'Tất cả' },
                { id: 'ANNOUNCEMENT', label: 'Thông báo' },
                { id: 'MATERIAL', label: 'Tài liệu' },
                { id: 'ASSIGNMENT', label: 'Bài tập' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`btn rounded-1 ${
                    selectedCategory === cat.id ? 'btn-dark' : 'btn-outline-secondary'
                  }`}
                  style={{ fontSize: '12px' }}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {activeClasses.length > 1 && (
            <div className="col-12 col-md-3">
              <select
                className="form-select form-select-sm rounded-1"
                value={selectedClassFilter}
                onChange={(e) => setSelectedClassFilter(e.target.value)}
              >
                <option value="ALL">Tất cả lớp ({activeClasses.length})</option>
                {activeClasses.map((c) => (
                  <option key={c.classId} value={c.classId}>
                    {c.className} ({c.grade})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className={activeClasses.length > 1 ? 'col-12 col-md-4' : 'col-12 col-md-7'}>
            <input
              type="text"
              className="form-control form-control-sm rounded-1"
              placeholder="Tìm theo tiêu đề, nội dung hoặc giáo viên..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger border rounded-1 py-2 px-3 small mb-0">{error}</div>
      )}

      {/* Danh sách bài đăng */}
      {loading ? (
        <div className="card border rounded-1 p-4 bg-white text-center text-muted small">
          Đang tải danh sách bài đăng...
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="card border rounded-1 p-4 bg-white text-center">
          <div className="fw-semibold text-dark mb-1">Chưa có bài đăng nào</div>
          <small className="text-muted">
            {activeClass
              ? 'Hiện giảng viên chưa đăng thông báo, tài liệu hay bài tập nào phù hợp với bộ lọc.'
              : 'Bạn chưa được xếp vào lớp học nào.'}
          </small>
        </div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {filteredPosts.map((post) => {
            const meta = CATEGORY_META[post.category] || {
              label: post.category,
              cls: 'text-bg-secondary',
              icon: '📄',
            };
            const isOpen = Boolean(expandedPosts[post.id]);
            const isViewed = Boolean(viewedPosts[post.id]);

            return (
              <div
                key={post.id}
                className={`card border rounded-1 p-3 bg-white ${
                  post.isPinned ? 'border-dark' : ''
                }`}
              >
                <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
                  <div className="d-flex flex-wrap align-items-center gap-2">
                    {post.isPinned && (
                      <span className="badge text-bg-dark rounded-1" style={{ fontSize: '11px' }}>
                        📌 Đã ghim
                      </span>
                    )}
                    <span className={`badge ${meta.cls} rounded-1`} style={{ fontSize: '11px' }}>
                      {meta.icon} {meta.label}
                    </span>
                    {post.class && (
                      <span className="badge text-bg-light border text-dark rounded-1" style={{ fontSize: '11px' }}>
                        {post.class.className} ({post.class.grade})
                      </span>
                    )}
                    {isViewed && (
                      <span className="badge text-bg-light border text-success rounded-1" style={{ fontSize: '10.5px' }}>
                        ✓ Đã xem
                      </span>
                    )}
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    <small className="text-muted" style={{ fontSize: '11.5px' }}>
                      {formatDateTime(post.createdAt)}
                    </small>
                    <button
                      type="button"
                      onClick={() => handleTogglePost(post.id)}
                      className="btn btn-outline-dark btn-sm rounded-1 px-2 py-0"
                      style={{ fontSize: '12px' }}
                    >
                      {isOpen ? 'Thu gọn' : 'Xem chi tiết'}
                    </button>
                  </div>
                </div>

                <h6
                  className="fw-bold text-dark mb-1"
                  role="button"
                  style={{ cursor: 'pointer' }}
                  onClick={() => handleTogglePost(post.id)}
                >
                  {post.title}
                </h6>

                {isOpen && (
                  <div
                    className="text-dark small my-2 p-3 bg-light border rounded-1"
                    style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}
                  >
                    {post.content}
                  </div>
                )}

                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pt-2 border-top mt-2">
                  <small className="text-secondary" style={{ fontSize: '12px' }}>
                    Giảng viên: <strong>{post.teacher?.teacherName || 'Giảng viên'}</strong>
                  </small>

                  {post.attachmentUrl && isSafeUrl(post.attachmentUrl) && (
                    <a
                      href={post.attachmentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => recordPostClick(post.id, 'DOWNLOAD')}
                      className="btn btn-dark btn-sm rounded-1 px-3"
                      style={{ fontSize: '12px' }}
                    >
                      📎 Mở / Tải tài liệu đính kèm
                    </a>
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

export default StudentPostsView;
