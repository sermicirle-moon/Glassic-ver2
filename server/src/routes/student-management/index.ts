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

    // Xóa đồng thời Student và User liên kết trong 1 transaction để giải phóng email & username
    await prisma.$transaction([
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
