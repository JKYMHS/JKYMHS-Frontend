import { formatShortRange } from '@/shared/lib/date'
import type { ContentItem, FestivalItem } from './types'

export type SummaryPart = { text: string; strong?: boolean }

/** 비교 요약 카드 문장: 기간이 겹치는 축제, 쉬는 날이 있는 관광지 (PRD 002-06, 002-08) */
export function compareSummary(items: ContentItem[]): SummaryPart[] {
  const parts: SummaryPart[] = []
  const festivals = items.filter((i): i is FestivalItem => i.kind === 'festival')

  // 가장 먼저 겹치는 두 축제를 찾아 함께 다닐 수 있는 날을 알려 준다
  for (let a = 0; a < festivals.length; a++) {
    for (let b = a + 1; b < festivals.length; b++) {
      const start =
        festivals[a].startDate > festivals[b].startDate
          ? festivals[a].startDate
          : festivals[b].startDate
      const end =
        festivals[a].endDate < festivals[b].endDate ? festivals[a].endDate : festivals[b].endDate
      if (start <= end) {
        parts.push({ text: `${festivals[a].name}·${festivals[b].name}`, strong: true })
        parts.push({ text: `는 ${formatShortRange(start, end)}에 겹쳐요. ` })
        a = festivals.length
        break
      }
    }
  }
  items.forEach((item) => {
    if (item.kind === 'attraction' && item.restDays.length > 0) {
      parts.push({ text: item.name, strong: true })
      parts.push({ text: `은 ${item.restDays.join('·')}요일 휴무예요. ` })
    }
  })
  if (parts.length === 0) parts.push({ text: '기간이 겹치거나 쉬는 날이 있는 곳은 없어요.' })
  return parts
}
