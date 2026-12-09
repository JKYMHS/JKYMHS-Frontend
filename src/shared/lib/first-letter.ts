/** 닉네임의 첫 글자. 이모지·조합형 한글도 한 글자로 자른다 */
export function firstLetter(nickname: string): string | undefined {
  const text = nickname.normalize('NFC').trim()
  const [first] = new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(text)
  return first?.segment.toLocaleUpperCase('ko')
}
