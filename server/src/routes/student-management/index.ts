import express from "express";
import type { Request, Response } from "express";
import { prisma } from "../../service/prisma.js";
import { requireAdmin } from "../../middlewares/require-admin.js";
import { NotFoundError } from "@xen-tickets/common";
import { getStudentsRouter } from "./get-students.js";
import { createStudentRouter } from "./create-student.js";
import { getStudentProfileRouter } from "./get-my-student-profile.js";
import { studentActivitiesRouter } from "./student-activities.js";

const router = express.Router();

router.use(getStudentProfileRouter);
router.use(studentActivitiesRouter);
router.use(getStudentsRouter);
router.use(createStudentRouter);

router.delete("/api/users/students/:studentId", requireAdmin, async (req: Request, res: Response) => {
    const { studentId } = req.params;
    const existingStudent = await prisma.student.findUnique({
        where: { studentId: String(studentId) }
    });
    if (!existingStudent) {
        throw new NotFoundError();
    }

    // Xóa đồng thời các bản ghi phụ thuộc, Student và User trong 1 transaction để tránh lỗi FK và giải phóng email/username
    await prisma.$transaction([
        prisma.invoice.deleteMany({
            where: { studentId: String(studentId) }
        }),
        prisma.grade.deleteMany({
            where: { studentId: String(studentId) }
        }),
        prisma.attendanceRecord.deleteMany({
            where: { studentId: String(studentId) }
        }),
        prisma.student_Class.deleteMany({
            where: { studentId: String(studentId) }
        }),
        prisma.student.delete({
            where: { studentId: String(studentId) }
        }),
        prisma.user.delete({
            where: { userId: existingStudent.userId }
        })
    ]);

    res.status(204).send({});
});

export { router as studentManagementRouter };
