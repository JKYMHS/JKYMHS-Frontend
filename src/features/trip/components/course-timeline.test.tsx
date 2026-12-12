import { render } from '@testing-library/react'
import type { CourseStop } from '../model/types'
import { CourseTimeline } from './course-timeline'

const stop = (over: Partial<CourseStop> = {}): CourseStop => ({
  kind: 'place',
  id: '1-0',
  contentId: 1,
  n: 1,
  time: '10:00',
  name: '덕수궁',
  meta: '고궁 · 1시간 30분',
  position: { lat: 37.5658, lng: 126.9751 },
  ...over,
})

describe('코스 타임라인 장소 썸네일', () => {
  it('대표 이미지 주소가 있으면 그린다', () => {
    const { container } = render(
      <CourseTimeline
        day={1}
        items={[stop({ thumbnailUrl: 'https://example.com/a.jpg' })]}
        onFocus={() => {}}
      />,
    )
    expect(container.querySelector('img')).toHaveAttribute('src', 'https://example.com/a.jpg')
  })

  it('주소가 없으면 이미지 없이 자리 색만 남긴다', () => {
    const { container } = render(<CourseTimeline day={1} items={[stop()]} onFocus={() => {}} />)
    expect(container.querySelector('img')).toBeNull()
  })
})
