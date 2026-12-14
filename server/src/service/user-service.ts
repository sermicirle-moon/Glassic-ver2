import { BadRequestError } from '@xen-tickets/common';
import { prisma } from './prisma.js';

export const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,30}$/;
export const USERNAME_ERROR_MSG =
    'Tên đăng nhập chỉ được chứa chữ cái, số, dấu chấm (.), gạch dưới (_) hoặc gạch nối (-), độ dài 3-30 ký tự (không chứa @ hoặc khoảng trắng)';

export class UserService {
    static normalizeEmail(email?: string | null): string | null {
        if (typeof email !== 'string') return null;
        const clean = email.trim().toLowerCase();
        return clean.length > 0 ? clean : null;
    }

    static validateUsernameFormat(username: string): string {
        const clean = username.trim();
        if (!USERNAME_REGEX.test(clean)) {
            throw new BadRequestError(USERNAME_ERROR_MSG);
        }
        return clean;
    }

    /**
     * Đảm bảo username là duy nhất toàn hệ thống (không phân biệt hoa thường)
     */
    static async assertUniqueUsername(username: string, excludeUserId?: string): Promise<string> {
        const clean = this.validateUsernameFormat(username);
        const existing = await prisma.user.findFirst({
            where: {
                username: { equals: clean, mode: 'insensitive' },
                ...(excludeUserId ? { userId: { not: excludeUserId } } : {})
            },
            select: { userId: true }
        });

        if (existing) {
            throw new BadRequestError('Tên đăng nhập (username) này đã được sử dụng');
        }

        return clean;
    }

    /**
     * Đảm bảo email là duy nhất trên toàn bộ bảng User, Teacher và Student
     */
    static async assertUniqueEmail(email: string, excludeUserId?: string): Promise<string> {
        const clean = this.normalizeEmail(email);
        if (!clean) {
            throw new BadRequestError('Email không hợp lệ');
        }

        const [dupUser, dupTeacher, dupStudent] = await Promise.all([
            prisma.user.findFirst({
                where: {
                    email: { equals: clean, mode: 'insensitive' },
                    ...(excludeUserId ? { userId: { not: excludeUserId } } : {})
                },
                select: { userId: true }
            }),
            prisma.teacher.findFirst({
                where: {
                    email: { equals: clean, mode: 'insensitive' },
                    ...(excludeUserId ? { userId: { not: excludeUserId } } : {})
                },
                select: { userId: true }
            }),
            prisma.student.findFirst({
                where: {
                    email: { equals: clean, mode: 'insensitive' },
                    ...(excludeUserId ? { userId: { not: excludeUserId } } : {})
                },
                select: { userId: true }
            })
        ]);

        if (dupUser || dupTeacher || dupStudent) {
            throw new BadRequestError('Email này đã được sử dụng bởi một tài khoản khác');
        }

        return clean;
    }

    /**
     * Sinh khóa kỹ thuật nội bộ userId dạng dãy số gọn (từ 100001) để liên kết bảng Teacher/Student & JWT.
     * Người dùng không cần nhớ hay nhập mã này khi đăng nhập.
     */
    static async getOrGenerateUserId(customUserId?: string): Promise<string> {
        if (customUserId && customUserId.trim()) {
            const cleanId = customUserId.trim();
            const existing = await prisma.user.findUnique({
                where: { userId: cleanId },
                select: { userId: true }
            });
            if (existing) {
                throw new BadRequestError('userId này đã tồn tại, vui lòng chọn userId khác');
            }
            return cleanId;
        }

        const latestUser = await prisma.user.findFirst({
            orderBy: { id: 'desc' },
            select: { id: true }
        });

        let candidateNum = 100001 + (latestUser?.id ?? 0);
        let candidate = String(candidateNum);
        while (await prisma.user.findUnique({ where: { userId: candidate }, select: { userId: true } })) {
            candidateNum += 1;
            candidate = String(candidateNum);
        }
        return candidate;
    }

    /**
     * Tự động tạo username hợp lệ, duy nhất từ email Google (dùng cho khởi tạo Super Admin bằng Google)
     */
    static async deriveUniqueUsernameFromEmail(email: string, preferredUsername?: string): Promise<string> {
        if (preferredUsername && preferredUsername.trim()) {
            return this.assertUniqueUsername(preferredUsername);
        }

        const rawPrefix = (email.split('@')[0] || 'admin')
            .toLowerCase()
            .replace(/[^a-z0-9._-]/g, '');

        let base = rawPrefix.length >= 3 ? rawPrefix.slice(0, 24) : `admin_${rawPrefix || 'root'}`;
        if (base.length < 3) base = 'superadmin';

        let candidate = base;
        let suffix = 1;
        while (
            await prisma.user.findFirst({
                where: { username: { equals: candidate, mode: 'insensitive' } },
                select: { userId: true }
            })
        ) {
            const suffixStr = String(suffix);
            candidate = `${base.slice(0, 30 - suffixStr.length)}${suffixStr}`;
            suffix += 1;
        }

        return candidate;
    }

    /**
     * Tra cứu người dùng theo 1 định danh duy nhất:
     * - Nếu có '@': tra cứu theo email (User.email, fallback Teacher.email / Student.email)
     * - Nếu không có '@': tra cứu theo username (không phân biệt hoa thường), fallback teacherId / studentId / userId cũ
     */
    static async findUserByIdentifier(rawIdentifier: string) {
        const identifier = rawIdentifier.trim();
        if (!identifier) return null;

        if (identifier.includes('@')) {
            const lowerEmail = identifier.toLowerCase();
            return prisma.user.findFirst({
                where: {
                    OR: [
                        { email: { equals: lowerEmail, mode: 'insensitive' } },
                        { teacher: { email: { equals: lowerEmail, mode: 'insensitive' } } },
                        { student: { email: { equals: lowerEmail, mode: 'insensitive' } } }
                    ]
                },
                include: {
                    teacher: true,
                    student: true
                }
            });
        }

        return prisma.user.findFirst({
            where: {
                OR: [
                    { username: { equals: identifier, mode: 'insensitive' } },
                    { teacher: { teacherId: identifier } },
                    { student: { studentId: identifier } },
                    { userId: identifier }
                ]
            },
            include: {
                teacher: true,
                student: true
            }
        });
    }
}
