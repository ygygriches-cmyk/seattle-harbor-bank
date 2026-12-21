export function isEmail(v: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
}

export function isStrongPassword(v: string) {
  return v.length >= 8 && /[A-Z]/.test(v) && /[a-z]/.test(v) && /\d/.test(v);
}

export function isPhone(v: string) {
  return /^[+\d][\d\s\-()]{7,}$/.test(v);
}

export function err(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}
