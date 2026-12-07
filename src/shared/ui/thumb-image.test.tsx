import { fireEvent, render } from '@testing-library/react'
import { ThumbImage } from './thumb-image'

describe('대표 이미지', () => {
  it('주소가 있으면 이미지를 그리고, 못 불러오면 지워서 자리 색을 보인다', () => {
    const { container } = render(
      <span className="relative">
        <ThumbImage src="https://example.com/a.jpg" />
      </span>,
    )
    const img = container.querySelector('img')!
    expect(img).toHaveAttribute('src', 'https://example.com/a.jpg')
    fireEvent.error(img)
    expect(container.querySelector('img')).toBeNull()
  })

  it('주소가 없으면 그리지 않는다', () => {
    const { container } = render(<ThumbImage src={null} />)
    expect(container.querySelector('img')).toBeNull()
  })

  it('못 불러온 뒤 다른 주소로 바뀌면 다시 그린다', () => {
    const { container, rerender } = render(<ThumbImage src="https://a.example/1.jpg" />)
    fireEvent.error(container.querySelector('img')!)
    expect(container.querySelector('img')).toBeNull()
    rerender(<ThumbImage src="https://a.example/2.jpg" />)
    expect(container.querySelector('img')).toHaveAttribute('src', 'https://a.example/2.jpg')
  })
})
