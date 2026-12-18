import express from 'express';
import type { Request, Response } from 'express';
import crypto from 'crypto';
import { EnrollmentStatus, InvoiceStatus } from '@prisma/client';
import { BadRequestError, NotAuthorizedError, NotFoundError } from '@xen-tickets/common';
import { prisma } from '../../service/prisma.js';
import { requireAdmin } from '../../middlewares/require-admin.js';
import { requireStudent } from '../../middlewares/require-student.js';

const router = express.Router();

const VALID_INVOICE_STATUSES = new Set<string>(Object.values(InvoiceStatus));

const sanitizeAscii = (input: string) =>
  input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^A-Za-z0-9\s-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const generateInvoiceCode = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `INV-${y}${m}${d}-${rand}`;
};

const buildVietQrUrl = (params: {
  bankCode: string;
  bankAccountNo: string;
  bankAccountName: string;
  amount: number;
  transferContent: string;
  template?: string;
}) => {
  const template = params.template || 'compact2';
  const bank = encodeURIComponent(params.bankCode.trim().toUpperCase());
  const acc = encodeURIComponent(params.bankAccountNo.trim());
  const query = new URLSearchParams({
    amount: String(params.amount),
    addInfo: params.transferContent,
    accountName: params.bankAccountName,
  });
  return `https://img.vietqr.io/image/${bank}-${acc}-${template}.png?${query.toString()}`;
};

const computeOverdueInfo = (status: string, dueDate: Date | string | null | undefined) => {
  if (status !== InvoiceStatus.UNPAID || !dueDate) {
    return { overdueDays: 0, overdueLevel: 0 as 0 | 1 | 2 | 3 };
  }
  const due = new Date(dueDate);
  if (Number.isNaN(due.getTime())) {
    return { overdueDays: 0, overdueLevel: 0 as 0 | 1 | 2 | 3 };
  }
  // So sánh theo ngày dương lịch (UTC+7 Việt Nam) để tính chính xác số ngày quá hạn
  const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
  const nowVn = new Date(Date.now() + VN_OFFSET_MS);
  const dueVn = new Date(due.getTime() + VN_OFFSET_MS);
  const todayDay = Math.floor(Date.UTC(nowVn.getUTCFullYear(), nowVn.getUTCMonth(), nowVn.getUTCDate()) / 86400000);
  const dueDay = Math.floor(Date.UTC(dueVn.getUTCFullYear(), dueVn.getUTCMonth(), dueVn.getUTCDate()) / 86400000);
  const overdueDays = Math.max(0, todayDay - dueDay);

  let overdueLevel: 0 | 1 | 2 | 3 = 0;
  if (overdueDays >= 3) overdueLevel = 3;
  else if (overdueDays === 2) overdueLevel = 2;
  else if (overdueDays === 1) overdueLevel = 1;

  return { overdueDays, overdueLevel };
};

const enrichInvoice = <
  T extends {
    status: string;
    dueDate: Date | string | null;
    bankCode: string;
    bankAccountNo: string;
    bankAccountName: string;
    amount: number;
    transferContent: string;
  },
>(
  invoice: T
) => {
  const { overdueDays, overdueLevel } = computeOverdueInfo(invoice.status, invoice.dueDate);
  return {
    ...invoice,
    overdueDays,
    overdueLevel,
    qrUrl: buildVietQrUrl({
      bankCode: invoice.bankCode,
      bankAccountNo: invoice.bankAccountNo,
      bankAccountName: invoice.bankAccountName,
      amount: invoice.amount,
      transferContent: invoice.transferContent,
    }),
  };
};

// ================= STUDENT ROUTES =================

// HỌC SINH: Lấy danh sách hóa đơn của mình
router.get('/api/users/students/me/invoices', requireStudent, async (req: Request, res: Response) => {
  const student = await prisma.student.findUnique({
    where: { userId: req.currentUser2!.userId },
    select: { studentId: true },
  });

  if (!student) {
    throw new NotFoundError();
  }

  const invoices = await prisma.invoice.findMany({
    where: { studentId: student.studentId },
    include: {
      class: {
        select: {
          classId: true,
          className: true,
          grade: true,
        },
      },
    },
    orderBy: [{ createdAt: 'desc' }],
  });

  res.send(invoices.map(enrichInvoice));
});

// HỌC SINH: Xác nhận đã chuyển khoản ngân hàng (chuyển sang PENDING_CONFIRMATION)
router.post(
  '/api/users/students/me/invoices/:invoiceId/submit-payment',
  requireStudent,
  async (req: Request, res: Response) => {
    const invoiceId = Number(req.params.invoiceId);
    if (Number.isNaN(invoiceId)) {
      throw new BadRequestError('Mã hóa đơn không hợp lệ');
    }

    const student = await prisma.student.findUnique({
      where: { userId: req.currentUser2!.userId },
      select: { studentId: true },
    });

    if (!student) {
      throw new NotFoundError();
    }

    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
    });

    if (!invoice) {
      throw new NotFoundError();
    }

    if (invoice.studentId !== student.studentId) {
      throw new NotAuthorizedError();
    }

    if (invoice.status === InvoiceStatus.PAID) {
      throw new BadRequestError('Hóa đơn này đã được xác nhận thanh toán');
    }

    if (invoice.status === InvoiceStatus.CANCELLED) {
      throw new BadRequestError('Hóa đơn này đã bị hủy');
    }

    const rawNote = req.body?.paymentNote ? String(req.body.paymentNote).trim() : '';
    if (rawNote.length > 300) {
      throw new BadRequestError('Ghi chú giao dịch không được vượt quá 300 ký tự');
    }

    const updated = await prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        status: InvoiceStatus.PENDING_CONFIRMATION,
        studentSubmittedAt: new Date(),
        paymentNote: rawNote || invoice.paymentNote || null,
      },
      include: {
        class: {
          select: {
            classId: true,
            className: true,
            grade: true,
          },
        },
      },
    });

    res.send(enrichInvoice(updated));
  }
);

// ================= ADMIN ROUTES =================

// ADMIN: Lấy toàn bộ danh sách hóa đơn
router.get('/api/users/invoices', requireAdmin, async (req: Request, res: Response) => {
  const statusFilter = req.query.status ? String(req.query.status) : undefined;
  const classIdFilter = req.query.classId ? String(req.query.classId) : undefined;
  const studentIdFilter = req.query.studentId ? String(req.query.studentId) : undefined;

  const invoices = await prisma.invoice.findMany({
    where: {
      ...(statusFilter && statusFilter !== 'ALL' && VALID_INVOICE_STATUSES.has(statusFilter)
        ? { status: statusFilter as InvoiceStatus }
        : {}),
      ...(classIdFilter && classIdFilter !== 'ALL' ? { classId: classIdFilter } : {}),
      ...(studentIdFilter ? { studentId: studentIdFilter } : {}),
    },
    include: {
      student: {
        select: {
          studentId: true,
          studentName: true,
          email: true,
          phoneNumber: true,
          enrollments: {
            select: {
              classId: true,
              status: true,
            },
          },
        },
      },
      class: {
        select: {
          classId: true,
          className: true,
          grade: true,
        },
      },
    },
    orderBy: [{ createdAt: 'desc' }],
  });

  res.send(invoices.map(enrichInvoice));
});

// ADMIN: Tạo hóa đơn (cho 1 học sinh hoặc hàng loạt cho cả lớp)
router.post('/api/users/invoices', requireAdmin, async (req: Request, res: Response) => {
  const {
    mode,
    studentId,
    classId,
    title,
    description,
    amount,
    dueDate,
    bankCode,
    bankAccountNo,
    bankAccountName,
  } = req.body;

  if (!title || !String(title).trim()) {
    throw new BadRequestError('Tiêu đề hóa đơn không được để trống');
  }

  const parsedAmount = Number(amount);
  if (!Number.isInteger(parsedAmount) || parsedAmount <= 0) {
    throw new BadRequestError('Số tiền phải là số nguyên dương (VNĐ)');
  }

  if (!bankCode || !String(bankCode).trim()) {
    throw new BadRequestError('Vui lòng chọn ngân hàng nhận thanh toán');
  }

  if (!bankAccountNo || !String(bankAccountNo).trim()) {
    throw new BadRequestError('Số tài khoản ngân hàng không được để trống');
  }

  if (!bankAccountName || !String(bankAccountName).trim()) {
    throw new BadRequestError('Tên chủ tài khoản không được để trống');
  }

  const parsedDueDate = dueDate
    ? new Date(dueDate)
    : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  if (Number.isNaN(parsedDueDate.getTime())) {
    throw new BadRequestError('Hạn thanh toán không hợp lệ');
  }

  const normalizedBankCode = String(bankCode).trim().toUpperCase();
  const normalizedAccNo = String(bankAccountNo).trim().replace(/\s+/g, '');
  const normalizedAccName = sanitizeAscii(String(bankAccountName)).toUpperCase() || String(bankAccountName).trim();

  let targetStudents: Array<{ studentId: string }> = [];
  let targetClassId: string | null = classId ? String(classId).trim() : null;

  if (mode === 'CLASS') {
    if (!targetClassId) {
      throw new BadRequestError('Vui lòng chọn lớp học để tạo hóa đơn hàng loạt');
    }
    const targetClass = await prisma.class.findUnique({
      where: { classId: targetClassId },
      include: {
        enrollments: {
          where: { status: EnrollmentStatus.ACTIVE },
          select: { studentId: true },
        },
      },
    });
    if (!targetClass) {
      throw new NotFoundError();
    }
    if (targetClass.enrollments.length === 0) {
      throw new BadRequestError('Lớp học này hiện chưa có học sinh đang theo học');
    }
    targetStudents = targetClass.enrollments.map((e) => ({ studentId: e.studentId }));
  } else {
    if (!studentId || !String(studentId).trim()) {
      throw new BadRequestError('Vui lòng chọn học sinh nhận hóa đơn');
    }
    const existingStudent = await prisma.student.findUnique({
      where: { studentId: String(studentId).trim() },
      select: { studentId: true },
    });
    if (!existingStudent) {
      throw new NotFoundError();
    }
    targetStudents = [{ studentId: existingStudent.studentId }];
  }

  const createdInvoices = await prisma.$transaction(
    targetStudents.map((s) => {
      const invoiceCode = generateInvoiceCode();
      const compactCode = invoiceCode.replace(/-/g, '');
      const cleanStudentId = sanitizeAscii(s.studentId);
      const transferContent = `GLASSIC ${compactCode} ${cleanStudentId}`.slice(0, 50);

      return prisma.invoice.create({
        data: {
          invoiceCode,
          title: String(title).trim(),
          description: description && String(description).trim() ? String(description).trim() : null,
          amount: parsedAmount,
          dueDate: parsedDueDate,
          bankCode: normalizedBankCode,
          bankAccountNo: normalizedAccNo,
          bankAccountName: normalizedAccName,
          transferContent,
          studentId: s.studentId,
          classId: targetClassId,
        },
        include: {
          student: {
            select: {
              studentId: true,
              studentName: true,
              email: true,
              phoneNumber: true,
            },
          },
          class: {
            select: {
              classId: true,
              className: true,
              grade: true,
            },
          },
        },
      });
    })
  );

  res.status(201).send({
    count: createdInvoices.length,
    invoices: createdInvoices.map(enrichInvoice),
  });
});

// ADMIN: Cập nhật trạng thái hóa đơn (Xác nhận đã thanh toán / Chưa thanh toán / Hủy)
router.patch('/api/users/invoices/:invoiceId/status', requireAdmin, async (req: Request, res: Response) => {
  const invoiceId = Number(req.params.invoiceId);
  if (Number.isNaN(invoiceId)) {
    throw new BadRequestError('Mã hóa đơn không hợp lệ');
  }

  const { status } = req.body;
  if (!status || !VALID_INVOICE_STATUSES.has(String(status))) {
    throw new BadRequestError('Trạng thái hóa đơn không hợp lệ');
  }

  const existing = await prisma.invoice.findUnique({
    where: { id: invoiceId },
  });

  if (!existing) {
    throw new NotFoundError();
  }

  const nextStatus = String(status) as InvoiceStatus;

  const updated = await prisma.invoice.update({
    where: { id: invoiceId },
    data: {
      status: nextStatus,
      paidAt: nextStatus === InvoiceStatus.PAID ? new Date() : null,
    },
    include: {
      student: {
        select: {
          studentId: true,
          studentName: true,
          email: true,
          phoneNumber: true,
        },
      },
      class: {
        select: {
          classId: true,
          className: true,
          grade: true,
        },
      },
    },
  });

  res.send(enrichInvoice(updated));
});

// ADMIN: Gia hạn / Cập nhật hạn thanh toán hóa đơn
router.patch('/api/users/invoices/:invoiceId/due-date', requireAdmin, async (req: Request, res: Response) => {
  const invoiceId = Number(req.params.invoiceId);
  if (Number.isNaN(invoiceId)) {
    throw new BadRequestError('Mã hóa đơn không hợp lệ');
  }

  const existing = await prisma.invoice.findUnique({ where: { id: invoiceId } });
  if (!existing) {
    throw new NotFoundError();
  }

  const { dueDate, extendDays } = req.body || {};
  let nextDueDate: Date | null = null;

  if (extendDays !== undefined) {
    const days = Number(extendDays);
    if (!Number.isInteger(days) || days <= 0 || days > 365) {
      throw new BadRequestError('Số ngày gia hạn phải là số nguyên từ 1 đến 365');
    }
    const base = existing.dueDate && existing.dueDate.getTime() > Date.now()
      ? existing.dueDate
      : new Date();
    nextDueDate = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
  } else if (dueDate) {
    nextDueDate = new Date(dueDate);
    if (Number.isNaN(nextDueDate.getTime())) {
      throw new BadRequestError('Ngày hạn thanh toán không hợp lệ');
    }
  } else {
    throw new BadRequestError('Vui lòng cung cấp ngày hạn mới hoặc số ngày gia hạn');
  }

  const updated = await prisma.invoice.update({
    where: { id: invoiceId },
    data: { dueDate: nextDueDate },
    include: {
      student: {
        select: {
          studentId: true,
          studentName: true,
          email: true,
          phoneNumber: true,
          enrollments: { select: { classId: true, status: true } },
        },
      },
      class: { select: { classId: true, className: true, grade: true } },
    },
  });

  res.send(enrichInvoice(updated));
});

// ADMIN: Cho nghỉ học (DROPPED) học sinh quá hạn học phí nghiêm trọng (bảo toàn lịch sử học tập & hóa đơn)
router.post('/api/users/invoices/:invoiceId/drop-student', requireAdmin, async (req: Request, res: Response) => {
  const invoiceId = Number(req.params.invoiceId);
  if (Number.isNaN(invoiceId)) {
    throw new BadRequestError('Mã hóa đơn không hợp lệ');
  }

  const existing = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      student: { select: { studentId: true, studentName: true } },
    },
  });

  if (!existing) {
    throw new NotFoundError();
  }

  const result = await prisma.student_Class.updateMany({
    where: {
      studentId: existing.studentId,
      status: EnrollmentStatus.ACTIVE,
      ...(existing.classId ? { classId: existing.classId } : {}),
    },
    data: {
      status: EnrollmentStatus.DROPPED,
    },
  });

  const updatedInvoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      student: {
        select: {
          studentId: true,
          studentName: true,
          email: true,
          phoneNumber: true,
          enrollments: { select: { classId: true, status: true } },
        },
      },
      class: { select: { classId: true, className: true, grade: true } },
    },
  });

  res.send({
    message: `Đã đánh dấu nghỉ học (DROPPED) cho học sinh ${existing.student.studentName} (${result.count} lớp).`,
    droppedCount: result.count,
    invoice: updatedInvoice ? enrichInvoice(updatedInvoice) : null,
  });
});

// ADMIN: Xóa hóa đơn
router.delete('/api/users/invoices/:invoiceId', requireAdmin, async (req: Request, res: Response) => {
  const invoiceId = Number(req.params.invoiceId);
  if (Number.isNaN(invoiceId)) {
    throw new BadRequestError('Mã hóa đơn không hợp lệ');
  }

  const existing = await prisma.invoice.findUnique({
    where: { id: invoiceId },
  });

  if (!existing) {
    throw new NotFoundError();
  }

  await prisma.invoice.delete({
    where: { id: invoiceId },
  });

  res.status(204).send({});
});

export { router as invoiceManagementRouter };
