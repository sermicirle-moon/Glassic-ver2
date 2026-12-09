import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';

// Chuyển hướng URL cũ sang màn hình tạo giáo viên mới chuẩn hóa
const LegacyCreateTeacherRedirect = () => {
  const router = useRouter();

  useEffect(() => {
    router.replace('/admin/teachers/new');
  }, [router]);

  return (
    <div className="container py-5 text-center small text-secondary">
      Đang chuyển hướng sang trang tạo giáo viên mới...{' '}
      <Link href="/admin/teachers/new" className="text-dark fw-semibold">
        Bấm vào đây nếu không tự chuyển
      </Link>
    </div>
  );
};

export default LegacyCreateTeacherRedirect;
