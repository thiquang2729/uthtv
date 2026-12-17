import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Tạo chữ viết tắt Avatar sạch (bỏ ngoặc đơn/vuông và ký hiệu số như "(QA)", "#500").
 */
export function getInitials(name?: string | null): string {
  if (!name) return "U"
  const cleaned = name.replace(/\([^)]*\)/g, " ").replace(/\[[^\]]*\]/g, " ")
  const letterWords = cleaned
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ""))
    .filter((w) => /\p{L}/u.test(w))
  if (letterWords.length === 0) return "U"
  if (letterWords.length === 1) return letterWords[0].slice(0, 2).toUpperCase()
  return (letterWords[0][0] + letterWords[letterWords.length - 1][0]).toUpperCase()
}
