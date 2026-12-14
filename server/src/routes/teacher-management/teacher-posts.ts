import express from 'express';
import type { Request, Response } from 'express';
import { prisma } from '../../service/prisma.js';
import { requireTeacher } from '../../middlewares/require-teacher.js';
import { requireStudent } from '../../middlewares/require-student.js';
import { BadRequestError, NotAuthorizedError, NotFoundError } from '@xen-tickets/common';

const router = express.Router();

const VALID_CATEGORIES = ['ANNOUNCEMENT', 'MATERIAL', 'ASSIGNMENT'] as const;
type PostCategoryType = (typeof VALID_CATEGORIES)[number];

// 1. Lấy danh sách bài đăng của giảng viên đang đăng nhập (kèm tổng lượt click)
router.get('/api/users/teachers/me/posts', requireTeacher, async (req: Request, res: Response) => {
  const userId = req.currentUser2!.userId;
  const classIdFilter = req.query.classId ? String(req.query.classId) : undefined;

  const teacher = await prisma.teacher.findUnique({
    where: { userId },
  });

  if (!teacher) {
    throw new NotFoundError();
  }

  const posts = await prisma.post.findMany({
    where: {
      teacherId: teacher.teacherId,
      ...(classIdFilter && classIdFilter !== 'ALL' ? { classId: classIdFilter } : {}),
    },
    include: {
      class: {
        select: {
          classId: true,
          className: true,
          grade: true,
        },
      },
      _count: {
        select: {
          clicks: true,
        },
      },
    },
    orderBy: [
      { isPinned: 'desc' },
      { createdAt: 'desc' },
    ],
  });

  res.send(posts);
});

// 2. Tạo bài đăng mới cho lớp phụ trách
router.post('/api/users/teachers/me/posts', requireTeacher, async (req: Request, res: Response) => {
  const userId = req.currentUser2!.userId;
  const { classId, title, content, category, attachmentUrl, isPinned } = req.body;

  if (!classId || !String(classId).trim()) {
    throw new BadRequestError('Vui lòng chọn lớp học nhận bài đăng');
  }

  if (!title || !String(title).trim()) {
    throw new BadRequestError('Tiêu đề bài đăng không được để trống');
  }

  if (!content || !String(content).trim()) {
    throw new BadRequestError('Nội dung bài đăng không được để trống');
  }

  const selectedCategory: PostCategoryType = VALID_CATEGORIES.includes(category)
    ? category
    : 'ANNOUNCEMENT';

  const teacher = await prisma.teacher.findUnique({
    where: { userId },
  });

  if (!teacher) {
    throw new NotFoundError();
  }

  const targetClass = await prisma.class.findUnique({
    where: { classId: String(classId) },
  });

  if (!targetClass) {
    throw new NotFoundError();
  }

  if (targetClass.homeroomTeacherId !== teacher.teacherId) {
    throw new NotAuthorizedError();
  }

  const createdPost = await prisma.post.create({
    data: {
      classId: String(classId),
      teacherId: teacher.teacherId,
      title: String(title).trim(),
      content: String(content).trim(),
      category: selectedCategory,
      attachmentUrl: attachmentUrl && String(attachmentUrl).trim() ? String(attachmentUrl).trim() : null,
      isPinned: Boolean(isPinned),
    },
    include: {
      class: {
        select: {
          classId: true,
          className: true,
          grade: true,
        },
      },
      _count: {
        select: {
          clicks: true,
        },
      },
    },
  });

  res.status(201).send(createdPost);
});

// 3. Cập nhật bài đăng (hoặc ghim / bỏ ghim)
router.put('/api/users/teachers/me/posts/:postId', requireTeacher, async (req: Request, res: Response) => {
  const userId = req.currentUser2!.userId;
  const postId = Number(req.params.postId);

  if (Number.isNaN(postId)) {
    throw new BadRequestError('Mã bài đăng không hợp lệ');
  }

  const teacher = await prisma.teacher.findUnique({
    where: { userId },
  });

  if (!teacher) {
    throw new NotFoundError();
  }

  const existingPost = await prisma.post.findUnique({
    where: { id: postId },
  });

  if (!existingPost) {
    throw new NotFoundError();
  }

  if (existingPost.teacherId !== teacher.teacherId) {
    throw new NotAuthorizedError();
  }

  const { classId, title, content, category, attachmentUrl, isPinned } = req.body;

  if (title !== undefined && !String(title).trim()) {
    throw new BadRequestError('Tiêu đề bài đăng không được để trống');
  }

  if (content !== undefined && !String(content).trim()) {
    throw new BadRequestError('Nội dung bài đăng không được để trống');
  }

  let nextClassId = existingPost.classId;
  if (classId !== undefined && String(classId) !== existingPost.classId) {
    const targetClass = await prisma.class.findUnique({
      where: { classId: String(classId) },
    });
    if (!targetClass) {
      throw new NotFoundError();
    }
    if (targetClass.homeroomTeacherId !== teacher.teacherId) {
      throw new NotAuthorizedError();
    }
    nextClassId = String(classId);
  }

  const nextCategory: PostCategoryType =
    category !== undefined && VALID_CATEGORIES.includes(category)
      ? category
      : existingPost.category;

  const updatedPost = await prisma.post.update({
    where: { id: postId },
    data: {
      classId: nextClassId,
      title: title !== undefined ? String(title).trim() : existingPost.title,
      content: content !== undefined ? String(content).trim() : existingPost.content,
      category: nextCategory,
      attachmentUrl:
        attachmentUrl !== undefined
          ? String(attachmentUrl).trim() || null
          : existingPost.attachmentUrl,
      isPinned: isPinned !== undefined ? Boolean(isPinned) : existingPost.isPinned,
    },
    include: {
      class: {
        select: {
          classId: true,
          className: true,
          grade: true,
        },
      },
      _count: {
        select: {
          clicks: true,
        },
      },
    },
  });

  res.send(updatedPost);
});

// 4. Xóa bài đăng
router.delete('/api/users/teachers/me/posts/:postId', requireTeacher, async (req: Request, res: Response) => {
  const userId = req.currentUser2!.userId;
  const postId = Number(req.params.postId);

  if (Number.isNaN(postId)) {
    throw new BadRequestError('Mã bài đăng không hợp lệ');
  }

  const teacher = await prisma.teacher.findUnique({
    where: { userId },
  });

  if (!teacher) {
    throw new NotFoundError();
  }

  const existingPost = await prisma.post.findUnique({
    where: { id: postId },
  });

  if (!existingPost) {
    throw new NotFoundError();
  }

  if (existingPost.teacherId !== teacher.teacherId) {
    throw new NotAuthorizedError();
  }

  await prisma.post.delete({
    where: { id: postId },
  });

  res.status(204).send({});
});

// 5. Ghi nhận lượt click xem bài đăng / tải tài liệu của Học sinh (đúng tiền tố /api/users cho Ingress)
router.post('/api/users/posts/:postId/click', requireStudent, async (req: Request, res: Response) => {
  const userId = req.currentUser2!.userId;
  const postId = Number(req.params.postId);
  const actionType = req.body?.actionType === 'DOWNLOAD' ? 'DOWNLOAD' : 'VIEW';

  if (Number.isNaN(postId)) {
    throw new BadRequestError('Mã bài đăng không hợp lệ');
  }

  const student = await prisma.student.findUnique({
    where: { userId },
  });

  if (!student) {
    throw new NotFoundError();
  }

  const post = await prisma.post.findUnique({
    where: { id: postId },
  });

  if (!post) {
    throw new NotFoundError();
  }

  // Chống spam: bỏ qua nếu học sinh vừa click cùng hành động trên bài này trong 5 giây gần nhất
  const fiveSecondsAgo = new Date(Date.now() - 5000);
  const recentClick = await prisma.postClick.findFirst({
    where: {
      postId,
      studentId: student.studentId,
      actionType,
      createdAt: { gte: fiveSecondsAgo },
    },
  });

  if (recentClick) {
    return res.status(200).send({ recorded: false, reason: 'debounced' });
  }

  const click = await prisma.postClick.create({
    data: {
      postId,
      studentId: student.studentId,
      actionType,
    },
  });

  res.status(201).send({ recorded: true, click });
});

// 6. Học sinh lấy danh sách bài đăng & tài liệu của lớp đang theo học
router.get('/api/users/students/me/classes/:classId/posts', requireStudent, async (req: Request, res: Response) => {
  const userId = req.currentUser2!.userId;
  const classId = String(req.params.classId);

  const student = await prisma.student.findUnique({
    where: { userId },
  });

  if (!student) {
    throw new NotFoundError();
  }

  const enrollment = await prisma.student_Class.findUnique({
    where: {
      studentId_classId: {
        studentId: student.studentId,
        classId,
      },
    },
  });

  if (!enrollment || !['ACTIVE', 'COMPLETED'].includes(enrollment.status)) {
    throw new NotAuthorizedError();
  }

  const posts = await prisma.post.findMany({
    where: { classId },
    include: {
      teacher: {
        select: {
          teacherId: true,
          teacherName: true,
        },
      },
    },
    orderBy: [
      { isPinned: 'desc' },
      { createdAt: 'desc' },
    ],
  });

  res.send(posts);
});

export { router as teacherPostsRouter };