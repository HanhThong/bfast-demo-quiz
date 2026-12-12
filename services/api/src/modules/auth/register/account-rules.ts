const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const isValidEmail = (email: string): boolean => email.length <= 254 && EMAIL.test(email)

export function passwordProblem(password: string): string | undefined {
  if ([...password].length < 8) return 'PASSWORD_TOO_SHORT'
  if (!/\d/.test(password)) return 'PASSWORD_NEEDS_DIGIT'
  if (!/\p{L}/u.test(password)) return 'PASSWORD_NEEDS_LETTER'
  return undefined
}
