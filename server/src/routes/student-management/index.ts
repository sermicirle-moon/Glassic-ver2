import express from "express";
import { getStudentProfileRouter } from "./get-my-student-profile.js";
import { studentActivitiesRouter } from "./student-activities.js";
import { getStudentsRouter } from "./get-students.js";
import { getStudentDetailRouter } from "./get-student-detail.js";
import { createStudentRouter } from "./create-student.js";
import { updateStudentRouter } from "./update-student.js";
import { deleteStudentRouter } from "./delete-student.js";

const router = express.Router();

// Đặt các route /me lên trên cùng trước các route có tham số :studentId
router.use(getStudentProfileRouter);
router.use(studentActivitiesRouter);

// Các route quản trị học sinh (ADMIN)
router.use(getStudentsRouter);
router.use(getStudentDetailRouter);
router.use(createStudentRouter);
router.use(updateStudentRouter);
router.use(deleteStudentRouter);

export { router as studentManagementRouter };
