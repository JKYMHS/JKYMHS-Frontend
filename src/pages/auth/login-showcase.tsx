import { CalendarCheck, Footprints, MapPinned, Sparkles, TramFront } from 'lucide-react'
import { Logo } from '@/shared/ui'

/** 예시 코스. 실제 추천 결과가 아니라 화면 소개용이다 */
const STOPS = [
  { time: '10:00', name: '경복궁', category: '궁', reason: '연인과 천천히 걷기 좋은 궁궐' },
  {
    time: '12:30',
    name: '국립민속박물관',
    category: '박물관',
    reason: '옛 생활 모습을 함께 보는 실내 전시',
  },
  {
    time: '15:00',
    name: '북촌한옥마을',
    category: '전통마을',
    reason: '한옥 골목을 산책하기 좋은 마을',
  },
] as const

const MOVES = [
  { icon: Footprints, label: '도보 8분' },
  { icon: TramFront, label: '버스 12분' },
] as const

const FEATURES = [
  { icon: MapPinned, label: '축제·관광지를 지도에서 찾고 비교' },
  { icon: Sparkles, label: '조건만 고르면 AI가 코스 3개 제안' },
  { icon: CalendarCheck, label: '저장한 일정을 구글 캘린더로' },
] as const

/** 로그인 화면 왼쪽: 서비스 소개와 예시 코스 카드 (디자인 01) */
export function LoginShowcase() {
  return (
    <section
      aria-label="어디 갈래 소개"
      className="relative flex flex-1 flex-col justify-between overflow-hidden bg-[linear-gradient(160deg,#0B7BC4_0%,#085E96_100%)] px-14 py-14 text-white"
    >
      {/* 은은한 지도 격자 */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:48px_48px] opacity-[0.08]"
      />
      <Logo className="relative text-[22px] text-white" />

      <figure className="relative mx-auto w-full max-w-[400px]">
        <div className="rounded-[20px] bg-white p-6 text-ink shadow-panel">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-soft px-2.5 py-1 text-xs font-semibold text-sky-text">
              <Sparkles aria-hidden size={12} />
              AI 추천 코스
            </span>
            <span className="rounded-full bg-field px-2 py-0.5 text-[13px] font-semibold text-sub">
              예시 화면
            </span>
          </div>
          <p className="mt-3 text-lg font-bold tracking-[-0.01em]">종로 한옥 산책 코스</p>
          <p className="mt-1 text-[13px] text-sub">연인과 · 당일 · 여유롭게</p>
          <ol className="mt-5">
            {STOPS.map((stop, i) => {
              const move = MOVES[i]
              return (
                <li key={stop.name} className="relative flex gap-3.5 pb-4 last:pb-0">
                  {move && (
                    <span
                      aria-hidden
                      className="absolute top-7 bottom-0 left-[13px] w-px bg-line"
                    />
                  )}
                  <span className="relative flex size-7 shrink-0 items-center justify-center rounded-full bg-sky text-[13px] font-bold text-white">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-baseline gap-2">
                      <span className="font-mono text-xs text-muted">{stop.time}</span>
                      <span className="text-[15px] font-semibold">{stop.name}</span>
                      <span className="text-xs text-muted">{stop.category}</span>
                    </p>
                    <p className="mt-0.5 text-[13px] text-sub">{stop.reason}</p>
                    {move && (
                      <p className="mt-2 inline-flex items-center gap-1 text-xs text-muted">
                        <move.icon aria-hidden size={12} />
                        {move.label}
                      </p>
                    )}
                  </div>
                </li>
              )
            })}
          </ol>
        </div>
        <figcaption className="sr-only">AI가 만든 여행 코스의 예시</figcaption>
      </figure>

      <div className="relative flex flex-col gap-5">
        <p className="text-[36px] leading-[1.25] font-bold tracking-[-0.025em]">
          취향대로 짠 여행 코스,
          <br />
          지도 위에서 바로.
        </p>
        <ul className="flex flex-col gap-2.5 text-[15px] text-white">
          {FEATURES.map((feature) => (
            <li key={feature.label} className="flex items-center gap-2.5">
              <feature.icon aria-hidden size={18} className="text-white" />
              {feature.label}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
