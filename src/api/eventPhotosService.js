// This URL points to a session-verified extapi proxy, never directly to the key-protected MinIO API.
export const eventPhotosProxy = import.meta.env?.VITE_EVENT_PHOTOS_PROXY_URL || '';
export const PHOTO_BUCKET = 'eurovision';
export const MAX_PHOTO_SIZE = 50 * 1024 * 1024;
const types = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export function validatePhoto(file) {
  if (!types.includes(file.type)) return 'Choose a JPEG, PNG, WebP or GIF image.';
  if (file.size > MAX_PHOTO_SIZE) return 'Each image must be 50 MiB or smaller.';
  if (!file.size) return 'This file is empty.';
  return null;
}
export function photoFolder(year) {
  if (!/^\d{4}$/.test(String(year)) || Number(year) < 2025) throw new Error('Invalid event year.');
  return `gallery/${year}/`;
}
function endpoint(year) {
  photoFolder(year);
  if (!eventPhotosProxy) throw new Error('Secure photo uploads are not connected yet.');
  return `${eventPhotosProxy.replace(/\/$/, '')}/${year}`;
}
async function read(response) {
  if (!response.ok) throw new Error(response.status === 401 || response.status === 403 ? 'Sign in with a verified session to upload photos.' : `Photo request failed (${response.status}). Please try again.`);
  return response.json();
}
export async function getEventPhotos(year) {
  const body = await read(await fetch(endpoint(year), { credentials: 'include' }));
  if (!Array.isArray(body)) throw new Error('The gallery returned an invalid response.');
  return body.filter(p => p.bucket === PHOTO_BUCKET && p.key?.startsWith(photoFolder(year)) && types.includes(p.content_type));
}
export async function uploadEventPhoto(file, year) {
  const error = validatePhoto(file);
  if (error) throw new Error(error);
  const form = new FormData();
  form.append('file', file);
  return read(await fetch(endpoint(year), { method: 'POST', credentials: 'include', body: form }));
}
