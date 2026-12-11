import express from 'express';
import type { Request, Response } from 'express';
import { prisma } from '../../service/prisma.js';
import { requireTeacher } from '../../middlewares/require-teacher.js';
import { Password } from '../../service/password.js';
import { UserService } from '../../service/user-service.js';
import { BadRequestError, NotFoundError } from '@xen-tickets/common';

const router = express.Router();

// 1. Lấy hồ sơ của giảng viên đang đăng nhập
router.get('/api/users/teachers/me', requireTeacher, async (req: Request, res: Response) => {
  const userId = req.currentUser2!.userId;

  const teacher = await prisma.teacher.findFirst({
    where: { userId },
  });

  if (!teacher) {
    throw new NotFoundError();
  }

  res.send({
    ...teacher,
    username: req.currentUser2!.username,
  });
});

// 2. Giảng viên tự cập nhật thông tin cá nhân
router.put('/api/users/teachers/me', requireTeacher, async (req: Request, res: Response) => {
  const userId = req.currentUser2!.userId;
  const { teacherName, email, phoneNumber, gender, dateOfBirth, address } = req.body;

  if (!teacherName || !teacherName.trim()) {
    throw new BadRequestError('Họ và tên giảng viên không được để trống');
  }

  const existingTeacher = await prisma.teacher.findFirst({
    where: { userId },
  });

  if (!existingTeacher) {
    throw new NotFoundError();
  }

  let nextEmail = existingTeacher.email;
  let emailChanged = false;
  if (email !== undefined) {
    const cleanEmail = await UserService.assertUniqueEmail(String(email), userId);
    const prevEmail = UserService.normalizeEmail(existingTeacher.email);
    emailChanged = prevEmail !== cleanEmail;
    nextEmail = cleanEmail;
  }

  const [, updatedTeacher] = await prisma.$transaction([
    prisma.user.update({
      where: { userId },
      data: {
        ...(email !== undefined ? { email: nextEmail } : {}),
        ...(emailChanged ? { googleId: null } : {}),
      },
    }),
    prisma.teacher.update({
      where: { teacherId: existingTeacher.teacherId },
      data: {
        teacherName: teacherName.trim(),
        email: nextEmail,
        phoneNumber: phoneNumber !== undefined ? phoneNumber : existingTeacher.phoneNumber,
        gender: gender !== undefined ? gender : existingTeacher.gender,
        dateOfBirth: dateOfBirth !== undefined ? dateOfBirth : existingTeacher.dateOfBirth,
        address: address !== undefined ? address : existingTeacher.address,
      },
    }),
  ]);

  res.send(updatedTeacher);
});

// 3. Đổi mật khẩu
router.put('/api/users/teachers/me/password', requireTeacher, async (req: Request, res: Response) => {
  const userId = req.currentUser2!.userId;
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    throw new BadRequestError('Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới');
  }

  if (newPassword.length < 6) {
    throw new BadRequestError('Mật khẩu mới phải có ít nhất 6 ký tự');
  }

  const user = await prisma.user.findUnique({
    where: { userId },
  });

  if (!user) {
    throw new NotFoundError();
  }

  if (!user.password) {
    throw new BadRequestError(
      'Tài khoản này đang dùng đăng nhập Google và chưa có mật khẩu. Vui lòng dùng chức năng Quên mật khẩu (OTP qua email) để thiết lập mật khẩu lần đầu.'
    );
  }

  const isMatch = await Password.compare(user.password, currentPassword);
  if (!isMatch) {
    throw new BadRequestError('Mật khẩu hiện tại không chính xác');
  }

  const hashedPassword = await Password.toHash(newPassword);
  await prisma.user.update({
    where: { userId },
    data: { password: hashedPassword },
  });

  res.send({ message: 'Đổi mật khẩu thành công' });
});

export { router as getMyTeacherProfileRouter };
