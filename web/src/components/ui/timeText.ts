// 9, 09, 930, 9:30, 9.30 -> hours from 0 to 23, then (not necessarily) minutes from 00 to 59
const TIME = /^([01]?\d|2[0-3])(?:[:.]?([0-5]\d))?$/

/** What someone typed -> 09:30. Empty when it isn't an hour. */
export function readTime(text: string): string {
  const found = TIME.exec(text.trim())
  if (found === null) return ''
  const [, hour, minute = '00'] = found // the first element is the whole text, not needed
  return `${hour.padStart(2, '0')}:${minute}`
}
