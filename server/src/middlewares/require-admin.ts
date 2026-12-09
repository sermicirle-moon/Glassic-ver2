import type { Request, Response, NextFunction } from 'express';
import { NotAuthorizedError } from '@xen-tickets/common';
import { isAdminRole } from './require-super-admin.js';

export const requireAdmin = (req: Request, _res: Response, next: NextFunction) => {
    if (!req.currentUser2) {
        throw new NotAuthorizedError();
    }
    if (!isAdminRole(req.currentUser2.role)) {
        throw new NotAuthorizedError();
    }
    next();
};
