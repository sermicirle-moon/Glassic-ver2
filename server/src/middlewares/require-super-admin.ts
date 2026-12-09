import type { Request, Response, NextFunction } from 'express';
import { NotAuthorizedError } from '@xen-tickets/common';

export const isSuperAdminRole = (role?: string | null): boolean => {
    return role?.toUpperCase() === 'SUPER_ADMIN';
};

export const isAdminRole = (role?: string | null): boolean => {
    const normalized = role?.toUpperCase();
    return normalized === 'ADMIN' || normalized === 'SUPER_ADMIN';
};

export const requireSuperAdmin = (req: Request, _res: Response, next: NextFunction) => {
    if (!req.currentUser2) {
        throw new NotAuthorizedError();
    }
    if (!isSuperAdminRole(req.currentUser2.role)) {
        throw new NotAuthorizedError();
    }
    next();
};
