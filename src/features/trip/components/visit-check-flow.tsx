import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { formatPeriod } from '@/shared/lib/date'
import { tripKeys } from '../api/queries'
import { visitCheckApi } from '../api/requests'
import { VisitCheckModal } from './visit-check-modal'

/**
 * 방문 확인 (FUNC-003-09 · VISIT_CHECK_*): 확정 일정안의 장소별 방문 여부·만족도.
 * 고른 것만 저장하고, "나중에"는 다음에 다시 묻도록 미룬다
 */
export function VisitCheckFlow({
  tripId,
  period,
  planName,
  onClose,
  onSaved,
}: {
  tripId: number
  period?: { start: string; end: string }
  planName?: string
  onClose: () => void
  onSaved: (result: { checked: number; total: number }) => void
}) {
  const client = useQueryClient()
  const { data } = useQuery({
    queryKey: ['visit-check', tripId],
    queryFn: () => visitCheckApi.get(tripId),
  })
  const done = () => client.invalidateQueries({ queryKey: tripKeys.all })
  const save = useMutation({
    mutationFn: (items: { itemId: number; visited: boolean; rating: number | null }[]) =>
      visitCheckApi.save(tripId, { items }),
    onSuccess: (res) => {
      void done()
      onSaved({ checked: res.checked, total: res.total })
    },
  })
  const later = useMutation({
    mutationFn: () => visitCheckApi.dismiss(tripId),
    onSettled: () => {
      void done()
      onClose()
    },
  })
  if (!data) return null

  const places = Object.fromEntries(
    data.days.map((d) => [
      d.dayNumber,
      d.items.map((i) => ({
        id: String(i.itemId),
        name: i.name,
        visited: i.visited ?? undefined,
        rating: i.rating ?? 0,
      })),
    ]),
  )
  return (
    <VisitCheckModal
      open
      onOpenChange={(open) => !open && onClose()}
      title={data.title}
      period={period ? formatPeriod(period.start, period.end) : ''}
      planName={planName ?? '확정 일정안'}
      places={places}
      pending={save.isPending}
      onLater={() => later.mutate()}
      onSave={(list) =>
        save.mutate(
          list
            .filter((p) => p.visited !== undefined)
            .map((p) => ({
              itemId: Number(p.id),
              visited: p.visited!,
              rating: p.visited && p.rating ? p.rating : null,
            })),
        )
      }
    />
  )
}
