import { isValidPhoneNumber } from "react-phone-number-input";

export function isValidEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

export function isValidPhone(v: string): boolean {
  const t = v.trim();
  if (!t) return true;
  return isValidPhoneNumber(t);
}
