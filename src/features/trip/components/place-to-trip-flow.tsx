import { useState } from 'react'
import { useRegionOptions } from '@/features/explore'
import { AppError } from '@/shared/api'
import { useAddPlanItem, useCreateTrip, useTripTargets } from '../api/queries'
import { COMPANION_OPTIONS } from '../model/options'
import { AddToTripModal, type AddTarget } from './add-to-trip-modal'
import { NewTripModal } from './new-trip-modal'

/**
 * 상세 "+ 일정에 추가" 흐름 (FUNC-004-06, 004-01)
 * 어느 여행에 담을지 묻고(TRIP_TARGETS) 고른 일차 마지막에 추가한다(ITEM_ADD).
 * 같은 날 이미 있으면 안내하고 "그래도 담기"로 다시 보낸다. 새 여행을 만들면 1일차에 담는다.
 */
export function PlaceToTripFlow({
  content,
  onClose,
  onAdded,
}: {
  content: { id: number; name: string; period: string }
  onClose: () => void
  onAdded: (result: { tripId: number; title: string }) => void
}) {
  const [step, setStep] = useState<'pick' | 'new'>('pick')
  const targets = useTripTargets({ contentId: content.id })
  const regions = useRegionOptions()
  const addItem = useAddPlanItem()
  const createTrip = useCreateTrip()
  const [duplicate, setDuplicate] = useState<AddTarget>()

  const add = (target: AddTarget, allowDuplicate = false) =>
    addItem.mutate(
      {
        tripId: target.tripId,
        planId: target.planId,
        contentId: content.id,
        dayNumber: target.dayNumber,
        allowDuplicate,
      },
      {
        onSuccess: (res) => onAdded({ tripId: target.tripId, title: res.tripTitle }),
        onError: (e) => {
          if (e instanceof AppError && e.is('SCHEDULE_ITEM_DUPLICATE')) setDuplicate(target)
        },
      },
    )

  const addError = addItem.error instanceof AppError ? addItem.error.message : undefined

  return (
    <>
      {step === 'pick' && targets.data && (
        <AddToTripModal
          open
          onOpenChange={(open) => !open && onClose()}
          placeName={content.name}
          placePeriod={content.period}
          trips={targets.data.trips}
          onNewTrip={() => setStep('new')}
          error={addError}
          pending={addItem.isPending}
          addLabel={duplicate ? '그래도 담기' : '담기'}
          onAdd={(target) => add(target, Boolean(duplicate))}
        />
      )}
      <NewTripModal
        open={step === 'new'}
        onOpenChange={(open) => !open && onClose()}
        regions={regions}
        companions={COMPANION_OPTIONS}
        pending={createTrip.isPending || addItem.isPending}
        error={createTrip.error instanceof AppError ? createTrip.error.message : undefined}
        onCreate={(body) =>
          createTrip.mutate(body, {
            onSuccess: (res) =>
              add({ tripId: res.id, planId: res.planId, dayNumber: 1, title: body.title }),
          })
        }
      />
    </>
  )
}
