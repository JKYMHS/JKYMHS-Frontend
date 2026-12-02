import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui'
import { startGoogleAuth, type OAuthPurpose } from '../model/google-oauth'

/** "Google로 계속하기" 버튼 (01, 14-1). 구글 인가 화면으로 보낸다 (TRD 4.4) */
export function GoogleButton({
  className,
  label = 'Google로 계속하기',
  purpose = 'login',
  returnTo,
}: {
  className?: string
  label?: string
  purpose?: OAuthPurpose
  /** 로그인 뒤 돌아올 주소 */
  returnTo?: string
}) {
  return (
    <Button
      type="button"
      variant="secondary"
      size="xl"
      onClick={() => startGoogleAuth(purpose, returnTo)}
      className={cn('w-full gap-2.5 text-[15px]', className)}
    >
      <span aria-hidden className="size-[18px] rounded-full border border-line bg-field" />
      {label}
    </Button>
  )
}
