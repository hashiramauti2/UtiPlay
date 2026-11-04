import { useState } from 'react'
import type { PlaySession } from '../services/play-api'
import { Icon } from './Icon'

export function AccountAvatar({ photoUrl, provider }: {
  photoUrl?: string | null
  provider?: PlaySession['profile_provider']
}) {
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null)
  const hasPhoto = photoUrl && photoUrl !== failedPhoto

  return <span className={`account-avatar-frame account-avatar-${provider || 'player'}`} aria-hidden="true">
    <span className={`account-avatar${hasPhoto ? '' : ' is-game-avatar'}`}>
      {hasPhoto
        ? <img src={photoUrl} alt="" width={64} height={64} onError={() => setFailedPhoto(photoUrl)} />
        : <img className="account-avatar-mascot" src="/assets/brand/utiplay-mark.png" alt="" width={64} height={64} />}
      {!hasPhoto && provider === 'uticlass' && <Icon name="school" className="account-avatar-cap" />}
    </span>
    {provider && <span className="account-avatar-provider" title={provider === 'google' ? 'Google' : provider === 'utiverse' ? 'Utiverse' : 'UtiClass'}>
      {provider === 'google'
        ? <svg viewBox="0 0 48 48"><path fill="#4285F4" d="M43.6 20.5H24v8h11.2c-1 5.1-5.4 8-11.2 8a12.5 12.5 0 1 1 0-25c3 0 5.5 1 7.6 3l5.9-5.9A20.7 20.7 0 0 0 24 3a21 21 0 1 0 0 42c12 0 20-8.4 20-20.2 0-1.4-.1-2.9-.4-4.3Z" /><path fill="#34A853" d="M24 45c5.7 0 10.5-1.9 14-5.1l-6.9-5.4a13 13 0 0 1-7.1 2 12.5 12.5 0 0 1-11.8-8.6l-7.1 5.5A21 21 0 0 0 24 45Z" /><path fill="#FBBC05" d="M12.2 27.9a12.5 12.5 0 0 1 0-7.8l-7.1-5.5a21 21 0 0 0 0 18.8l7.1-5.5Z" /><path fill="#EA4335" d="M24 11.5c3 0 5.5 1 7.6 3l5.9-5.9A20.7 20.7 0 0 0 24 3 21 21 0 0 0 5.1 14.6l7.1 5.5A12.5 12.5 0 0 1 24 11.5Z" /></svg>
        : <Icon name={provider === 'utiverse' ? 'user' : 'school'} />}
    </span>}
  </span>
}
