import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { formatMonthDay, formatPeriod } from '@/shared/lib/date'
import { planApi, tripApi } from './requests'
import type { ItemAddRequest, TripCreateRequest, TripFilter, TripUpdateRequest } from './types'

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

/** 내 여행 목록 (FUNC-004-03 · TRIP_LIST). 필터별 개수와 방문 확인 대상도 함께 온다 */
export function useTripList(filter: TripFilter) {
  return useQuery({
    queryKey: tripKeys.list(filter),
    queryFn: () => tripApi.list({ filter, size: 50 }),
    placeholderData: keepPreviousData,
  })
}

/** 여행 상세 (FUNC-004-04 · TRIP_DETAIL) */
export function useTripDetail(tripId: number | undefined) {
  return useQuery({
    queryKey: tripKeys.detail(tripId ?? 0),
    queryFn: () => tripApi.detail(tripId!),
    enabled: tripId !== undefined,
  })
}

/** 일정안 상세 (FUNC-004-02 · PLAN_DETAIL) */
export function usePlanDetail(tripId: number | undefined, planId: number | undefined | null) {
  return useQuery({
    queryKey: tripKeys.plan(tripId ?? 0, planId ?? 0),
    queryFn: () => planApi.detail(tripId!, planId!),
    enabled: tripId !== undefined && !!planId,
  })
}

/** 여행·일정안을 바꾸는 요청들. 성공하면 여행 관련 조회를 모두 새로 받는다 */
export function useTripMutations(tripId: number) {
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: tripKeys.all })
  const opts = { onSuccess: refresh }
  return {
    update: useMutation({
      mutationFn: (body: TripUpdateRequest) => tripApi.update(tripId, body),
      ...opts,
    }),
    remove: useMutation({ mutationFn: () => tripApi.remove(tripId), ...opts }),
    copy: useMutation({ mutationFn: () => tripApi.copy(tripId), ...opts }),
    confirm: useMutation({
      mutationFn: (planId: number) => tripApi.confirmPlan(tripId, planId),
      ...opts,
    }),
    createPlan: useMutation({
      mutationFn: (name?: string) => planApi.create(tripId, name),
      ...opts,
    }),
    copyPlan: useMutation({
      mutationFn: (planId: number) => planApi.copy(tripId, planId),
      ...opts,
    }),
    renamePlan: useMutation({
      mutationFn: ({ planId, name }: { planId: number; name: string }) =>
        planApi.rename(tripId, planId, name),
      ...opts,
    }),
    removePlan: useMutation({
      mutationFn: (planId: number) => planApi.remove(tripId, planId),
      ...opts,
    }),
  }
}
