// DEMO ONLY (AA-133): stand-in for firebase-storage.js. Nothing is stored; downloads are "not found".
const notHere = () => Object.assign(new Error('Not in the demo'), { code: 'storage/object-not-found' });
export function getStorage() { return {}; }
export function connectStorageEmulator() {}
export function ref(s, p) { return { fullPath: p || '', name: String(p || '').split('/').pop() }; }
export async function getDownloadURL() { throw notHere(); }
export async function getBlob() { throw notHere(); }
export async function getBytes() { throw notHere(); }
export async function getMetadata() { throw notHere(); }
export async function uploadBytes(r) { return { ref: r, metadata: {} }; }
export async function deleteObject() {}
