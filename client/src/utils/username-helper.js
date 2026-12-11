export const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{3,30}$/;

export const suggestUsernameFromEmail = (email) => {
  if (!email || typeof email !== 'string') return '';
  const prefix = email.trim().split('@')[0] || '';
  return prefix
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 30);
};
