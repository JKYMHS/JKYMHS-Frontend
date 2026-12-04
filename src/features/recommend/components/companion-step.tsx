import { Chip, OptionCard, RadioMark, Toggle } from '@/shared/ui'
import type { ChildAgeGroup } from '../api/types'
import type { CompanionOption } from '../model/types'

const AGES: { value: ChildAgeGroup; label: string }[] = [
  { value: 'INFANT', label: '영유아' },
  { value: 'ELEMENTARY', label: '초등학생' },
  { value: 'TEEN', label: '중고등학생' },
]

/** 07-4 동행 + 아이 나이(아이 동반) + 실내 위주로 짜기 */
export function CompanionStep({
  options,
  companionId,
  childAgeGroup,
  indoor,
  onCompanionChange,
  onChildAgeChange,
  onIndoorChange,
}: {
  options: CompanionOption[]
  companionId?: string
  childAgeGroup?: ChildAgeGroup
  indoor: boolean
  onCompanionChange: (id: string) => void
  onChildAgeChange: (age: ChildAgeGroup) => void
  onIndoorChange: (indoor: boolean) => void
}) {
  return (
    <>
      <div role="radiogroup" aria-label="동행" className="flex flex-col gap-2.5">
        {options.map((o) => (
          <OptionCard
            key={o.id}
            role="radio"
            aria-checked={o.id === companionId}
            selected={o.id === companionId}
            onClick={() => onCompanionChange(o.id)}
            className="grid grid-cols-[28px_minmax(0,1fr)] items-center gap-3.5 p-[18px]"
          >
            <RadioMark checked={o.id === companionId} />
            <span className="flex flex-col gap-[3px]">
              <span className="text-[17px] font-semibold">{o.name}</span>
              <span className="text-sm text-sub">{o.description}</span>
            </span>
          </OptionCard>
        ))}
      </div>
      {companionId === 'kids' && (
        <div role="radiogroup" aria-label="아이 나이" className="flex items-center gap-2 pt-1">
          <span className="text-sm font-semibold">아이 나이</span>
          {AGES.map((a) => (
            <Chip
              key={a.value}
              role="radio"
              aria-checked={childAgeGroup === a.value}
              selected={childAgeGroup === a.value}
              onClick={() => onChildAgeChange(a.value)}
              className="px-3.5 py-2 text-sm"
            >
              {a.label}
            </Chip>
          ))}
        </div>
      )}
      <label className="mt-4 grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-xl bg-[#F8FAFB] px-[18px] py-4 shadow-[inset_0_0_0_1px_var(--color-line)]">
        <span className="flex flex-col gap-[3px]">
          <span className="text-[15px] font-semibold">실내 위주로 짜기</span>
          <span className="text-[13px] text-sub">
            비 오는 날이나 더운 날에 좋아요. 실외 장소를 빼지는 않아요
          </span>
        </span>
        <Toggle checked={indoor} onCheckedChange={onIndoorChange} label="실내 위주로 짜기" />
      </label>
    </>
  )
}
