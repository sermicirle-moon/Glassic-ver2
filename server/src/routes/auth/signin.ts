import express from "express";
import { body } from "express-validator";
import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { validateRequest, BadRequestError } from "@xen-tickets/common";
import { Password } from "../../service/password.js";
import { UserService } from "../../service/user-service.js";
import { isAdminRole } from "../../middlewares/require-super-admin.js";

const router = express.Router();

router.post(
  "/api/users/signin",
  [
    body("password")
      .trim()
      .notEmpty()
      .withMessage("Mật khẩu không được để trống")
  ],
  validateRequest,
  async (req: Request, res: Response) => {
    const rawIdentifier =
      typeof req.body.identifier === "string" && req.body.identifier.trim()
        ? req.body.identifier.trim()
        : typeof req.body.id === "string"
        ? req.body.id.trim()
        : "";

    if (!rawIdentifier) {
      throw new BadRequestError("Tên đăng nhập hoặc email không được để trống");
    }

    const password = String(req.body.password).trim();
    const rawRole = typeof req.body.role === "string" ? req.body.role.trim().toUpperCase() : "";

    const existingUser = await UserService.findUserByIdentifier(rawIdentifier);

    if (!existingUser) {
      throw new BadRequestError("Tên đăng nhập, email hoặc mật khẩu không chính xác");
    }

    // Tương thích ngược: chỉ kiểm tra role nếu client cũ chủ động truyền lên
    if (rawRole) {
      const existingRole = existingUser.role.toUpperCase();
      const roleMatches =
        rawRole === "ADMIN" ? isAdminRole(existingRole) : existingRole === rawRole;
      if (!roleMatches) {
        throw new BadRequestError("Tên đăng nhập, email hoặc mật khẩu không chính xác");
      }
    }

    if (!existingUser.password) {
      throw new BadRequestError(
        "Tài khoản này chỉ sử dụng đăng nhập bằng Google và chưa có mật khẩu. Vui lòng chọn 'Đăng nhập bằng Google' hoặc bấm 'Quên mật khẩu' để thiết lập mật khẩu."
      );
    }

    const passwordsMatch = await Password.compare(existingUser.password, password);
    if (!passwordsMatch) {
      throw new BadRequestError("Tên đăng nhập, email hoặc mật khẩu không chính xác");
    }

    const userJwt = jwt.sign(
      {
        id: existingUser.id,
        userId: existingUser.userId,
        username: existingUser.username,
        role: existingUser.role
      },
      process.env.JWT_KEY!
    );

    req.session = {
      jwt: userJwt
    };

    const { password: _, ...userWithoutPassword } = existingUser;

    res.status(200).send(userWithoutPassword);
  }
);

export { router as signinRouter };
