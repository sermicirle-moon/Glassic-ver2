import express from "express";
import 'express-async-errors';
import cookieSession from "cookie-session";
import { errorHandler, NotFoundError, currentUser2 } from '@xen-tickets/common';
import { prisma } from './service/prisma.js';

import { signupRouter } from "./routes/auth/signup.js";
import { signinRouter } from "./routes/auth/signin.js";
import { signoutRouter } from "./routes/auth/signout.js";
import { currentUserRouter } from "./routes/auth/current-user.js";
import { googleAuthRouter } from "./routes/auth/google-auth.js";
import { forgotPasswordRouter } from "./routes/auth/forgot-password.js";
import { teacherManagementRouter } from "./routes/teacher-management/index.js";
import { studentManagementRouter } from "./routes/student-management/index.js";
import { classManagementRouter } from "./routes/class-management/index.js";
import { scheduleManagementRouter } from "./routes/schedule-management/index.js";
import { adminManagementRouter } from "./routes/admin-management/index.js";
import { invoiceManagementRouter } from "./routes/invoice-management/index.js";

const app = express();

// Ẩn thông tin framework Express (giảm lộ bề mặt tấn công)
app.disable('x-powered-by');

// Tin tưởng proxy (Nginx Ingress Controller) để nhận diện HTTPS (X-Forwarded-Proto)
app.set('trust proxy', true);

// Bộ HTTP Security Headers chuẩn cho API
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cache-Control', 'no-store');
    next();
});

// Giới hạn kích thước JSON body để chống DoS payload lớn
app.use(express.json({ limit: '1mb' }));

// Health check endpoints (cho Docker HEALTHCHECK & Kubernetes Liveness/Readiness Probes)
app.get('/api/users/healthz', (_req, res) => {
    res.status(200).send({ status: 'ok' });
});

app.get('/api/users/readyz', async (_req, res) => {
    try {
        await prisma.$queryRaw`SELECT 1`;
        res.status(200).send({ status: 'ready' });
    } catch (_err) {
        res.status(503).send({ status: 'not_ready' });
    }
});

// Cấu hình cookie-session an toàn để lưu trữ JWT
const isCookieSecure = process.env.COOKIE_SECURE === 'true';
app.use(
    cookieSession({
        signed: false,
        httpOnly: true,
        sameSite: 'lax',
        secure: isCookieSecure
    })
);

// Middleware giải mã JWT từ session thành req.currentUser2
app.use(currentUser2);

// Đăng ký các routes auth
app.use(signupRouter);
app.use(signinRouter);
app.use(signoutRouter);
app.use(currentUserRouter);
app.use(googleAuthRouter);
app.use(forgotPasswordRouter);

// Đăng ký các routes quản lý
app.use(adminManagementRouter);
app.use(teacherManagementRouter);
app.use(studentManagementRouter);
app.use(classManagementRouter);
app.use(scheduleManagementRouter);
app.use(invoiceManagementRouter);

app.all('*', async (_req, _res) => {
    throw new NotFoundError();
});

app.use(errorHandler);

const start = async () => {
    if (!process.env.DATABASE_URL) {
        throw new Error('DATABASE_URL must be defined');
    }
    if (!process.env.JWT_KEY) {
        throw new Error('JWT_KEY must be defined');
    }

    try {
        await prisma.$connect();
        console.log("Đã kết nối thành công tới Database!");

        const PORT = Number(process.env.PORT) || 3000;
        const server = app.listen(PORT, () => {
            console.log(`Server đang lắng nghe trên port ${PORT}!`);
        });

        // Graceful shutdown khi Kubernetes xoay vòng Pod
        const shutdown = async (signal: string) => {
            console.log(`Nhận tín hiệu ${signal}, đang đóng server an toàn...`);
            server.close(async () => {
                await prisma.$disconnect();
                process.exit(0);
            });
            setTimeout(() => process.exit(1), 10000).unref();
        };

        process.on('SIGTERM', () => shutdown('SIGTERM'));
        process.on('SIGINT', () => shutdown('SIGINT'));
    } catch (err) {
        console.error("Lỗi kết nối Database:", err);
        process.exit(1);
    }
};

start();
