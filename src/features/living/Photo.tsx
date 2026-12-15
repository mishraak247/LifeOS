import { useEffect, useRef } from 'react'
import { usePlanner } from '../../app/planner'
import type { Asset } from '../../db/living'
import { attachImage, compress } from '../../db/assets'
export function Photo({ id, alt = '' }: { id: string; alt?: string }) {
  const { state } = usePlanner(),
    ref = useRef<HTMLImageElement>(null)
  const blob = state.assets.find((a) => a.id === id)?.blob
  useEffect(() => {
    if (!blob || !ref.current) return
    return attachImage(ref.current, blob)
  }, [blob])
  return blob ? <img className="local-photo" ref={ref} alt={alt} /> : null
}
export function Upload({ onPhoto, busy }: { onPhoto: (a: Asset) => void; busy: (v: boolean) => void }) {
  const { setError } = usePlanner()
  return (
    <label className="wide">
      Photo
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={async (e) => {
          const file = e.target.files?.[0]
          if (!file) return
          busy(true)
          setError('')
          try {
            onPhoto(await compress(file))
          } catch {
            setError('Choose JPEG, PNG or WebP up to 10 MiB and 40 megapixels.')
          } finally {
            busy(false)
          }
        }}
      />
    </label>
  )
}
