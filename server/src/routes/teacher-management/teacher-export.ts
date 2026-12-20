import express from 'express';
import type { Request, Response } from 'express';
import ExcelJS from 'exceljs';
import { prisma } from '../../service/prisma.js';
import { requireTeacher } from '../../middlewares/require-teacher.js';
import { NotAuthorizedError, NotFoundError } from '@xen-tickets/common';

const router = express.Router();

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const THIN_BORDER = {
  top: { style: 'thin' as const, color: { argb: 'FFD1D5DB' } },
  left: { style: 'thin' as const, color: { argb: 'FFD1D5DB' } },
  bottom: { style: 'thin' as const, color: { argb: 'FFD1D5DB' } },
  right: { style: 'thin' as const, color: { argb: 'FFD1D5DB' } },
};

const HEADER_FILL = {
  type: 'pattern' as const,
  pattern: 'solid' as const,
  fgColor: { argb: 'FF212529' }, // Khớp tông đen của Glassic UI
};

const ZEBRA_FILL = {
  type: 'pattern' as const,
  pattern: 'solid' as const,
  fgColor: { argb: 'FFF8F9FA' },
};

const CLASS_STATUS_MAP: Record<string, string> = {
  ACTIVE: 'Đang hoạt động',
  INACTIVE: 'Tạm dừng',
  CLOSED: 'Đã kết thúc',
};

const formatDateVN = (value: Date | string | null | undefined): string => {
  if (!value) return '';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

const setupSheetBanner = (
  sheet: ExcelJS.Worksheet,
  lastColLetter: string,
  title: string,
  subtitle: string
) => {
  sheet.mergeCells(`A1:${lastColLetter}1`);
  const titleCell = sheet.getCell('A1');
  titleCell.value = title;
  titleCell.font = { name: 'Arial', size: 14, bold: true, color: { argb: 'FF111827' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
  sheet.getRow(1).height = 28;

  sheet.mergeCells(`A2:${lastColLetter}2`);
  const subCell = sheet.getCell('A2');
  subCell.value = subtitle;
  subCell.font = { name: 'Arial', size: 10, italic: true, color: { argb: 'FF4B5563' } };
  subCell.alignment = { vertical: 'middle', horizontal: 'center' };
  sheet.getRow(2).height = 18;

  sheet.getRow(3).height = 8; // Dòng đệm
};

const styleHeaderRow = (sheet: ExcelJS.Worksheet, headers: string[], rowIndex = 4) => {
  const headerRow = sheet.getRow(rowIndex);
  headerRow.values = headers;
  headerRow.height = 24;

  for (let c = 1; c <= headers.length; c++) {
    const cell = headerRow.getCell(c);
    cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = HEADER_FILL;
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = THIN_BORDER;
  }
};

const sendWorkbook = async (res: Response, workbook: ExcelJS.Workbook, fileName: string) => {
  const rawBuffer = await workbook.xlsx.writeBuffer();
  const safeFileName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');

  res.setHeader('Content-Type', XLSX_MIME);
  res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(Buffer.from(rawBuffer as unknown as Uint8Array));
};

// 1. Xuất Excel danh sách lớp học của giáo viên đang đăng nhập
router.get(
  '/api/users/teachers/me/classes/export',
  requireTeacher,
  async (req: Request, res: Response) => {
    const userId = req.currentUser2!.userId;

    const teacher = await prisma.teacher.findUnique({ where: { userId } });
    if (!teacher) {
      throw new NotFoundError();
    }

    const classes = await prisma.class.findMany({
      where: { homeroomTeacherId: teacher.teacherId },
      include: {
        enrollments: {
          where: { status: 'ACTIVE' },
          select: { studentId: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Glassic Management System';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('Danh sách lớp học', {
      views: [{ state: 'frozen', ySplit: 4 }],
    });

    // Không gán thuộc tính `header` ở đây để tránh exceljs ghi đè dòng tiêu đề A1
    sheet.columns = [
      { key: 'stt', width: 7 },
      { key: 'classId', width: 18 },
      { key: 'className', width: 34 },
      { key: 'grade', width: 14 },
      { key: 'startDate', width: 16 },
      { key: 'studentCount', width: 15 },
      { key: 'maxStudents', width: 15 },
      { key: 'status', width: 18 },
    ];

    const exportedAt = formatDateVN(new Date());
    setupSheetBanner(
      sheet,
      'H',
      'DANH SÁCH LỚP HỌC PHỤ TRÁCH',
      `Giáo viên: ${teacher.teacherName} | Tổng số lớp: ${classes.length} | Ngày xuất: ${exportedAt}`
    );

    const headers = [
      'STT',
      'Mã lớp',
      'Tên lớp',
      'Khối / Khóa',
      'Ngày bắt đầu',
      'Sĩ số hiện tại',
      'Sĩ số tối đa',
      'Trạng thái',
    ];
    styleHeaderRow(sheet, headers, 4);

    classes.forEach((cls, idx) => {
      const row = sheet.addRow({
        stt: idx + 1,
        classId: cls.classId,
        className: cls.className,
        grade: cls.grade || '',
        startDate: formatDateVN(cls.startDate ?? cls.createdAt),
        studentCount: cls.enrollments.length,
        maxStudents: cls.maxStudents ?? '',
        status: CLASS_STATUS_MAP[cls.status] || cls.status,
      });

      row.height = 20;
      for (let c = 1; c <= headers.length; c++) {
        const cell = row.getCell(c);
        cell.font = { name: 'Arial', size: 10 };
        cell.border = THIN_BORDER;
        if (idx % 2 === 1) cell.fill = ZEBRA_FILL;
        cell.alignment = {
          vertical: 'middle',
          horizontal: c === 3 ? 'left' : 'center',
        };
      }
      row.getCell(2).numFmt = '@';
    });

    sheet.autoFilter = 'A4:H4';

    await sendWorkbook(res, workbook, 'danh-sach-lop-hoc.xlsx');
  }
);

// 2. Xuất Excel danh sách học sinh / sinh viên của một lớp
router.get(
  '/api/users/teachers/me/classes/:classId/students/export',
  requireTeacher,
  async (req: Request, res: Response) => {
    const userId = req.currentUser2!.userId;
    const classId = String(req.params.classId);

    const teacher = await prisma.teacher.findUnique({ where: { userId } });
    if (!teacher) {
      throw new NotFoundError();
    }

    const targetClass = await prisma.class.findUnique({
      where: { classId },
      include: {
        enrollments: {
          where: { status: 'ACTIVE' },
          include: { student: true },
          orderBy: { studentId: 'asc' },
        },
      },
    });

    if (!targetClass) {
      throw new NotFoundError();
    }

    if (targetClass.homeroomTeacherId !== teacher.teacherId) {
      throw new NotAuthorizedError();
    }

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Glassic Management System';
    workbook.created = new Date();

    // Tên sheet Excel tối đa 31 ký tự và không chứa ký tự đặc biệt
    const safeSheetSuffix = targetClass.classId.replace(/[\\/?*[\]:]/g, '_').slice(0, 28);
    const sheet = workbook.addWorksheet(`HS_${safeSheetSuffix}`, {
      views: [{ state: 'frozen', ySplit: 4 }],
    });

    sheet.columns = [
      { key: 'stt', width: 7 },
      { key: 'studentId', width: 16 },
      { key: 'studentName', width: 26 },
      { key: 'gender', width: 11 },
      { key: 'dateOfBirth', width: 14 },
      { key: 'phoneNumber', width: 16 },
      { key: 'email', width: 28 },
      { key: 'address', width: 26 },
      { key: 'joinDate', width: 15 },
      { key: 'status', width: 14 },
    ];

    const exportedAt = formatDateVN(new Date());
    setupSheetBanner(
      sheet,
      'J',
      `DANH SÁCH SINH VIÊN - LỚP ${targetClass.className.toUpperCase()} (${targetClass.classId})`,
      `GVCN: ${teacher.teacherName} | Sĩ số: ${targetClass.enrollments.length} | Ngày xuất: ${exportedAt}`
    );

    const headers = [
      'STT',
      'Mã SV / HS',
      'Họ và tên',
      'Giới tính',
      'Ngày sinh',
      'Số điện thoại',
      'Email',
      'Địa chỉ',
      'Ngày tham gia',
      'Trạng thái',
    ];
    styleHeaderRow(sheet, headers, 4);

    targetClass.enrollments.forEach((enr, idx) => {
      const s = enr.student;
      const row = sheet.addRow({
        stt: idx + 1,
        studentId: s.studentId,
        studentName: s.studentName,
        gender: s.gender || '',
        dateOfBirth: formatDateVN(s.dateOfBirth),
        phoneNumber: s.phoneNumber || '',
        email: s.email || '',
        address: s.address || '',
        joinDate: formatDateVN(enr.joinDate),
        status: enr.status === 'ACTIVE' ? 'Đang học' : enr.status,
      });

      row.height = 20;
      for (let c = 1; c <= headers.length; c++) {
        const cell = row.getCell(c);
        cell.font = { name: 'Arial', size: 10 };
        cell.border = THIN_BORDER;
        if (idx % 2 === 1) cell.fill = ZEBRA_FILL;
        cell.alignment = {
          vertical: 'middle',
          horizontal: c === 3 || c === 7 || c === 8 ? 'left' : 'center',
        };
      }

      // Ép kiểu văn bản để Excel không cắt mất số 0 đầu hoặc chuyển mã sang dạng số
      row.getCell(2).numFmt = '@';
      row.getCell(6).numFmt = '@';
    });

    sheet.autoFilter = 'A4:J4';

    const safeClassId = targetClass.classId.replace(/[^a-zA-Z0-9_-]/g, '_');
    await sendWorkbook(res, workbook, `danh-sach-sinh-vien-${safeClassId}.xlsx`);
  }
);

export { router as teacherExportRouter };