import { Check } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import type { RecommendationPending, RecommendationStep } from '@/features/recommend'
import { cn } from '@/shared/lib/cn'
import { MapCanvas, MapPanel, MapPin } from '@/shared/map'
import { LeftPanel, SplitLayout } from '@/shared/ui'

const MAX_SECONDS = 30

/** 서버가 알려 주는 단계 (TRD 6.2). QUEUED는 시작 전 */
const STEPS: { step: RecommendationStep; label: string }[] = [
  { step: 'CANDIDATES', label: '후보 장소 고르기' },
  { step: 'COMPOSE', label: '일차별 코스 짜기' },
  { step: 'HOURS', label: '운영 시간 확인하기' },
  { step: 'ROUTES', label: '이동 경로·수단 계산하기' },
  { step: 'MEALS', label: '식사 시간 비워두기' },
]

/** 지도 자리의 후보 점 (장식, 좌표 아님) */
const DOTS = Array.from({ length: 26 }, (_, i) => ({
  x: 12 + ((i * 37) % 76),
  y: 14 + ((i * 53) % 72),
}))

/** AI 코스 생성 중 (디자인 08) · FUNC-003-02 · RECOMMEND_RESULT polling */
export function GeneratingView({
  conditions,
  status,
}: {
  conditions: string
  status?: RecommendationPending
}) {
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    const timer = window.setInterval(() => setElapsed((s) => s + 1), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const current = Math.max(
    0,
    STEPS.findIndex((s) => s.step === status?.step),
  )
  const shown = Math.min(DOTS.length, 4 + current * 5)

  return (
    <SplitLayout
      left={
        <LeftPanel className="gap-7 p-10">
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] text-sub">{conditions}</span>
            <h1 className="text-[28px] font-bold tracking-[-0.015em]">코스를 짜고 있어요</h1>
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex justify-between text-[13px] text-sub">
              <span>
                {current + 1} / {STEPS.length} 단계
              </span>
              <span className="font-mono">
                {elapsed}초 · 최대 {MAX_SECONDS}초
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="코스 생성 진행"
              aria-valuemin={0}
              aria-valuemax={STEPS.length}
              aria-valuenow={current}
              className="h-1.5 overflow-hidden rounded-[3px] bg-surface"
            >
              <div
                className="h-full rounded-[3px] bg-sky transition-[width] duration-1000"
                style={{ width: `${(current / STEPS.length) * 100}%` }}
              />
            </div>
          </div>
          <ol className="flex flex-col">
            {STEPS.map((s, i) => {
              const done = i < current
              const active = i === current
              const result =
                s.step === 'CANDIDATES' && status?.progress
                  ? `${status.progress.candidateCount} → ${status.progress.selectedCount}곳`
                  : undefined
              return (
                <li
                  key={s.step}
                  aria-current={active ? 'step' : undefined}
                  className={cn(
                    'grid grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-3 px-3 py-3.5',
                    active
                      ? 'rounded-[10px] bg-sky-soft shadow-[inset_0_0_0_1.5px_var(--color-sky)]'
                      : 'border-b border-surface last:border-b-0',
                  )}
                >
                  {done ? (
                    <span className="grid size-6 place-items-center rounded-full bg-ink text-white">
                      <Check size={13} strokeWidth={3.5} />
                    </span>
                  ) : active ? (
                    <span className="size-6 animate-spin rounded-full border-[3px] border-sky-line border-t-sky" />
                  ) : (
                    <span className="size-6 rounded-full border-[1.5px] border-line-strong" />
                  )}
                  <span
                    className={cn('text-[15px] font-semibold', !done && !active && 'text-muted')}
                  >
                    {s.label}
                  </span>
                  <span className="font-mono text-xs font-medium text-sub">{done && result}</span>
                </li>
              )
            })}
          </ol>
          <div className="mt-auto flex items-center justify-between text-[13px] text-sub">
            <span>30초가 넘으면 기본 추천 코스로 먼저 보여드려요</span>
            <Link to="/recommend?step=5" className="font-semibold text-ink">
              취소
            </Link>
          </div>
        </LeftPanel>
      }
      right={
        <>
          <MapCanvas river="none">
            {DOTS.map((d, i) => (
              <MapPin key={i} point={d}>
                <span
                  className={cn(
                    'block size-2.5 rounded-full',
                    i < shown ? 'bg-sky' : 'bg-[#B9C2C8]',
                  )}
                />
              </MapPin>
            ))}
          </MapCanvas>
          <MapPanel className="top-4 left-4 flex gap-4 rounded-[10px] px-3.5 py-2.5 text-xs text-sub">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-[#B9C2C8]" />
              후보
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-sky" />
              선택됨
            </span>
          </MapPanel>
        </>
      }
    />
  )
}
