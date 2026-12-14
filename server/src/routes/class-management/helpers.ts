import type { Request } from "express";
import { body } from "express-validator";
import { BadRequestError } from "@xen-tickets/common";
import { ClassStatus, EnrollmentStatus } from "@prisma/client";
import { prisma } from "../../service/prisma.js";

export const GRADES = ["Khối 10", "Khối 11", "Khối 12"];

// Kèm thông tin GVCN và lấy status của các enrollment để tính sĩ số chính xác theo từng trạng thái
export const classInclude = {
    homeroomTeacher: { select: { teacherId: true, teacherName: true } },
    enrollments: { select: { status: true } }
} as const;

export const toClassDto = (c: any) => {
    const { enrollments = [], _count, ...rest } = c;
    const statusCode: ClassStatus = rest.status;

    const statusMap: Record<string, string> = {
        ACTIVE: "Hoạt động",
        ARCHIVED: "Tạm ngưng",
        COMPLETED: "Đã hoàn thành"
    };

    let activeStudents = 0;
    let completedStudents = 0;
    let historyCount = 0;

    if (Array.isArray(enrollments) && enrollments.length > 0) {
        for (const e of enrollments) {
            if (e.status === EnrollmentStatus.ACTIVE) activeStudents += 1;
            else if (e.status === EnrollmentStatus.COMPLETED) completedStudents += 1;
            else if (e.status === EnrollmentStatus.TRANSFERRED || e.status === EnrollmentStatus.DROPPED) {
                historyCount += 1;
            }
        }
    } else if (typeof _count?.enrollments === "number") {
        activeStudents = _count.enrollments;
    }

    // Lớp đang hoạt động/tạm ngưng chỉ tính học sinh ACTIVE (chuyển lớp/thôi học sẽ tụt sĩ số ngay).
    // Lớp đã hoàn thành tính theo số học sinh hoàn thành khóa học (COMPLETED).
    const totalStudents =
        statusCode === ClassStatus.COMPLETED ? completedStudents : activeStudents;

    return {
        ...rest,
        statusCode,
        status: statusMap[statusCode] || statusCode,
        activeStudents,
        completedStudents,
        historyCount,
        totalStudents
    };
};

export const getParam = (req: Request, name: string): string => {
    const value = req.params[name];
    if (!value) {
        throw new BadRequestError(`Thiếu tham số ${name}`);
    }
    return value;
};

export const parseClassStatus = (status: unknown): ClassStatus | undefined => {
    if (typeof status !== "string") return undefined;
    const trimmed = status.trim();
    if (trimmed === "Hoạt động" || trimmed === "ACTIVE") return ClassStatus.ACTIVE;
    if (trimmed === "Tạm ngưng" || trimmed === "ARCHIVED") return ClassStatus.ARCHIVED;
    if (trimmed === "Đã hoàn thành" || trimmed === "COMPLETED") return ClassStatus.COMPLETED;
    return undefined;
};

// Trả về teacherId hợp lệ hoặc null nếu chưa gán GVCN
export const resolveHomeroomTeacher = async (raw: unknown): Promise<string | null> => {
    const teacherId = typeof raw === "string" ? raw.trim() : "";
    if (!teacherId) return null;
    const teacher = await prisma.teacher.findUnique({ where: { teacherId } });
    if (!teacher) {
        throw new BadRequestError("Giáo viên chủ nhiệm không tồn tại");
    }
    return teacherId;
};

export const parseDate = (val: unknown): Date | null => {
    if (!val || typeof val !== "string" || !val.trim()) return null;
    const d = new Date(val.trim());
    return isNaN(d.getTime()) ? null : d;
};

export const classValidators = [
    body("className")
        .trim()
        .notEmpty()
        .withMessage("Tên lớp học không được để trống"),
    body("grade")
        .trim()
        .isIn(GRADES)
        .withMessage("Khối phải là Khối 10, Khối 11 hoặc Khối 12"),
    body("maxStudents")
        .isInt({ min: 1, max: 100 })
        .withMessage("Sĩ số tối đa phải là số nguyên từ 1 đến 100")
];
