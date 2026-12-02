import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { formatMonthDay, formatPeriod } from '@/shared/lib/date'
import { planApi, tripApi } from './requests'
import type { ItemAddRequest, TripCreateRequest, TripFilter } from './types'

export const tripKeys = {
  all: ['trips'] as const,
  list: (filter: TripFilter) => ['trips', 'list', filter] as const,
  targets: (params: object) => ['trips', 'targets', params] as const,
  detail: (tripId: number) => ['trips', 'detail', tripId] as const,
  plan: (tripId: number, planId: number) => ['trips', 'plan', tripId, planId] as const,
}

/** 장소를 담을 수 있는 여행 (FUNC-004-06) → AddToTripModal 형태 */
export function useTripTargets(
  params: { contentId?: number; startDate?: string; endDate?: string },
  enabled = true,
) {
  return useQuery({
    queryKey: tripKeys.targets(params),
    queryFn: () => tripApi.targets(params),
    enabled,
    select: (res) => ({
      defaultTripId: res.defaultTripId,
      trips: res.items.map((t) => ({
        id: t.id,
        title: t.title,
        period: formatPeriod(t.startDate, t.endDate),
        planCount: t.planCount,
        overlaps: t.overlaps,
        selectable: t.selectable,
        dateMatched: t.dateMatched,
        dayCount: t.days.length,
        plans: t.plans.map((p) => ({ id: p.id, name: p.name, confirmed: p.isConfirmed })),
        days: t.days.map((d) => ({
          dayNumber: d.dayNumber,
          label: `${d.dayNumber}일차 · ${formatMonthDay(d.date)}`,
        })),
      })),
    }),
  })
}

/** 일정안 마지막 순서에 장소 추가 (FUNC-004-06) */
export function useAddPlanItem() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({
      tripId,
      planId,
      ...body
    }: ItemAddRequest & { tripId: number; planId: number }) =>
      planApi.addItem(tripId, planId, body),
    onSuccess: () => client.invalidateQueries({ queryKey: tripKeys.all }),
  })
}

/** 새 여행 만들기 (FUNC-004-01): 첫 일정안 "기본 코스"를 함께 만들고 확정한다 */
export function useCreateTrip() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: TripCreateRequest) => tripApi.create(body),
    onSuccess: () => client.invalidateQueries({ queryKey: tripKeys.all }),
  })
}
