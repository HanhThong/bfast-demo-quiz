export function isValidName(name: string): boolean {
  const length = [...name.trim()].length
  return length >= 2 && length <= 32
}
