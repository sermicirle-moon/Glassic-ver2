import express from "express";
<<<<<<< HEAD
import { getStudentsRouter } from "./get-students.js";
import { createStudentRouter } from "./create-student.js";
=======
import type { Request, Response } from "express";
import { prisma } from "../../service/prisma.js";
import { requireAdmin } from "../../middlewares/require-admin.js";
import { NotFoundError } from "@xen-tickets/common";
import { getStudentsRouter } from "./get-students.js";
import { createStudentRouter } from "./create-student.js";
import { getStudentProfileRouter } from "./get-my-student-profile.js";
>>>>>>> origin/hocsinh

const router = express.Router();

router.use(getStudentProfileRouter);
router.use(getStudentsRouter);
router.use(createStudentRouter);

<<<<<<< HEAD
=======
router.delete("/api/users/students/:studentId", requireAdmin, async (req: Request, res: Response) => {
    const { studentId } = req.params;   
    const existingStudent = await prisma.student.findUnique({
        where: { studentId: String(studentId) }
    });
    if(!existingStudent){
        throw new NotFoundError();
    }

    await prisma.student.delete({
        where: { studentId: String(studentId) }
    });
    res.status(204).send({});
});    

>>>>>>> origin/hocsinh
export { router as studentManagementRouter };
