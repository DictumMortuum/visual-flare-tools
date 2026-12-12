// Emails allowed to open admin-only pages (e.g. the confessions presentation).
export const ADMIN_EMAILS = ['theio.vrefos@gmail.com'];
export const isAdmin = email => !!email && ADMIN_EMAILS.includes(email.toLowerCase());
