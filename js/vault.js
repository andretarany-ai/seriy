// Код подарка нигде не лежит: ни в этом файле, ни в репозитории.
// Он зашифрован (AES-256-GCM) и едет внутри самой ссылки, после знака #.
// Эта часть адреса не уходит на сервер. Ключ собирается из соли и правильных ответов.
const te = new TextEncoder(), td = new TextDecoder();
const b64 = {
  enc: u8 => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  dec: s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)),
};
async function derive(answers, salt) {
  const base = await crypto.subtle.importKey('raw', te.encode(answers.join('|')), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 400000 }, base, 352));
  return { iv: bits.slice(32), key: await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']) };
}
export async function seal(text, answers) {
  const salt = crypto.getRandomValues(new Uint8Array(12));
  const { key, iv } = await derive(answers, salt);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(text)));
  const out = new Uint8Array(12 + ct.length); out.set(salt); out.set(ct, 12);
  return b64.enc(out);
}
export async function open(token, answers) {
  try {
    const raw = b64.dec(token);
    const { key, iv } = await derive(answers, raw.slice(0, 12));
    return td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, raw.slice(12)));
  } catch { return null; }
}
const KEY = 'seriy-gift';
export function token() {
  const h = location.hash.slice(1);
  try {
    if (h.length > 30) localStorage.setItem(KEY, h);
    return h.length > 30 ? h : localStorage.getItem(KEY);
  } catch { return h || null; }
}
