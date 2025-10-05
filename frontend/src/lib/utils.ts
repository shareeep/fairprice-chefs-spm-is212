import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}


// Format many date shapes to DD-MM-YYYY (keeps existing DD-MM-YYYY as-is)
export function formatDateDMY(value?: string): string {
  if (!value) return '';
  // Already in DD-MM-YYYY
  if (/^\d{2}-\d{2}-\d{4}$/.test(value)) return value;

  // Prefer proper Date parsing to respect local timezone and avoid UTC drift.
  // This covers ISO strings like "YYYY-MM-DDTHH:mm:ss(.sss)[Z]" and many other parsable forms.
  const parsed = new Date(value);
  if (!isNaN(parsed.getTime())) {
    const dd = String(parsed.getDate()).padStart(2, '0');
    const mm = String(parsed.getMonth() + 1).padStart(2, '0');
    const yyyy = parsed.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  }

  // If plain "YYYY-MM-DD", manually reorder to DD-MM-YYYY
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-');
    return `${d}-${m}-${y}`;
  }

  // Unknown format, return raw string
  return value;
}
