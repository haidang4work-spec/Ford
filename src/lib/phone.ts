/** Chuẩn hóa số điện thoại Việt Nam về dạng 0xxxxxxxxx. Không hợp lệ → null. */
export function normalizeVnPhone(raw: string): string | null {
  let s = raw.replace(/[\s.-]/g, '');
  if (s.startsWith('+84')) s = '0' + s.slice(3);
  else if (s.startsWith('84')) s = '0' + s.slice(2);
  if (/^0[35789]\d{8}$/.test(s)) return s;
  if (/^02\d{9}$/.test(s)) return s;
  return null;
}

export function zaloLink(phone: string): string {
  return `https://zalo.me/${phone}`;
}

export function telLink(phone: string): string {
  return `tel:${phone}`;
}
