export const isSuperAdmin = (role) => role?.toUpperCase() === 'SUPER_ADMIN';

export const isAdminRole = (role) => {
  const normalized = role?.toUpperCase();
  return normalized === 'ADMIN' || normalized === 'SUPER_ADMIN';
};
