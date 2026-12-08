import express from "express";
import { getAdminsRouter } from "./get-admins.js";
import { createAdminRouter } from "./create-admin.js";
import { resetAdminPasswordRouter } from "./reset-admin-password.js";
import { deleteAdminRouter } from "./delete-admin.js";

const router = express.Router();

router.use(getAdminsRouter);
router.use(createAdminRouter);
router.use(resetAdminPasswordRouter);
router.use(deleteAdminRouter);

export { router as adminManagementRouter };
