import express from "express";
import { getMyTeacherProfileRouter } from "./get-my-teacher-profile.js";
import { getMyClassesRouter } from "./get-my-classes.js";
import { teacherAttendanceRouter } from "./teacher-attendance.js";
import { teacherGradesRouter } from "./teacher-grades.js";
import { teacherPostsRouter } from "./teacher-posts.js";
import { teacherAnalyticsRouter } from "./teacher-analytics.js";
import { getTeachersRouter } from "./get-teachers.js";
import { getTeacherDetailRouter } from "./get-teacher-detail.js";
import { createTeacherRouter } from "./create-teacher.js";
import { updateTeacherRouter } from "./update-teacher.js";
import { resetTeacherPasswordRouter } from "./reset-teacher-password.js";
import { deleteTeacherRouter } from "./delete-teacher.js";
import { teacherExportRouter } from './teacher-export.js';
const router = express.Router();

// Đặt các route /me lên trên cùng trước các route có tham số :teacherId
router.use(getMyTeacherProfileRouter);
router.use(getMyClassesRouter);
router.use(teacherAttendanceRouter);
router.use(teacherGradesRouter);
router.use(teacherPostsRouter);
router.use(teacherAnalyticsRouter);

// Các route quản trị giáo viên (ADMIN)
router.use(getTeachersRouter);
router.use(getTeacherDetailRouter);
router.use(createTeacherRouter);
router.use(updateTeacherRouter);
router.use(resetTeacherPasswordRouter);
router.use(deleteTeacherRouter);
router.use(teacherExportRouter);

export { router as teacherManagementRouter };
