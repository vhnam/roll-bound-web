const firstLetter = (word: string) => String.fromCodePoint(word.codePointAt(0)!)

/** Upper-case first letters of the first and last words of the name. An empty name uses the email. */
export function initialsOf(name: string, email: string) {
  const words = (name.trim() || email.trim()).split(/\s+/).filter(Boolean)
  if (words.length === 0) return ''
  const last = words.length > 1 ? firstLetter(words[words.length - 1]) : ''
  return (firstLetter(words[0]) + last).toUpperCase()
}
