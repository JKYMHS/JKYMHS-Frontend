import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { MemoryRouter } from 'react-router'
import type { FestivalItem } from '../model/types'
import type { ContentSelection } from '../model/use-content-selection'
import { ContentMap } from './content-map'

const festival: FestivalItem = {
  kind: 'festival',
  id: 3,
  name: '정동야행',
  region: '서울 중구',
  thumbnailUrl: 'https://example.com/jeongdong.jpg',
  thumb: '#cfd6db',
  position: { lat: 37.566, lng: 126.975 },
  liked: false,
  startDate: '2026-10-23',
  endDate: '2026-10-25',
  period: '10.23 – 10.25',
  status: '예정',
  dday: 'D-4',
  popularity: 900,
}

function Harness({ item }: { item: FestivalItem }) {
  const [selectedId, select] = useState<number>()
  const selection = {
    selectedId,
    select,
    hover: () => {},
    compareIds: [],
    toggleCompare: () => {},
  } as unknown as ContentSelection
  return (
    <MemoryRouter>
      <div className="relative">
        <ContentMap items={[item]} selection={selection} />
      </div>
    </MemoryRouter>
  )
}

describe('탐색 지도 카드', () => {
  it('마커를 누르면 대표 이미지가 있는 카드를 띄운다', async () => {
    const { container } = render(<Harness item={festival} />)
    await userEvent.click(screen.getByRole('button', { name: '1. 정동야행' }))
    expect(screen.getByRole('link', { name: '자세히' })).toHaveAttribute('href', '/places/3')
    expect(container.querySelector('img')).toHaveAttribute('src', festival.thumbnailUrl)
  })

  it('이미지가 없으면 자리 색만 보인다', async () => {
    const { container } = render(<Harness item={{ ...festival, thumbnailUrl: null }} />)
    await userEvent.click(screen.getByRole('button', { name: '1. 정동야행' }))
    expect(screen.getByRole('link', { name: '자세히' })).toBeInTheDocument()
    expect(container.querySelector('img')).toBeNull()
  })
})
