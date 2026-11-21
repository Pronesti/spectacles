import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { croppedShare } from '../artistImages'
const trusted = (url: string | null | undefined): url is string => typeof url === 'string' && url.startsWith('https://')
const maxCroppedShare = 0.3
export function RemoteImage({ url, className, fallback = null }: { url: string | null | undefined; className?: string; fallback?: ReactNode }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  if (!trusted(url) || failedUrl === url) return <>{fallback}</>
  return <img className={className} src={url} alt="" loading="lazy" onError={() => setFailedUrl(url)} />
}
export function ConcertPhoto({ imageUrl, fallbackSrc, alt, fallbackAlt, fetchPriority }: { imageUrl: string | null; fallbackSrc: string; alt: string; fallbackAlt: string; fetchPriority?: 'high' | 'low' | 'auto' }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const [imageRatio, setImageRatio] = useState<{ url: string; ratio: number } | null>(null)
  const [slotRatio, setSlotRatio] = useState<number | null>(null)
  const slot = useRef<HTMLSpanElement>(null)
  const artist = trusted(imageUrl) && failedUrl !== imageUrl
  useEffect(() => {
    const element = slot.current
    if (!element) return
    const measure = () => { if (element.clientWidth > 0 && element.clientHeight > 0) setSlotRatio(element.clientWidth / element.clientHeight) }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [artist])
  if (!artist) return <img src={fallbackSrc} alt={fallbackAlt} fetchPriority={fetchPriority} />
  const known = imageRatio?.url === imageUrl ? imageRatio.ratio : null
  const contain = known !== null && slotRatio !== null && croppedShare(known, slotRatio) > maxCroppedShare
  return (
    <span ref={slot} className="artist-photo" data-fit={contain ? 'contain' : 'cover'} data-axis={known !== null && slotRatio !== null && known < slotRatio ? 'sides' : 'ends'}>
      {contain && <img className="photo-fill" src={imageUrl} alt="" aria-hidden="true" />}
      <img className="photo-main" src={imageUrl} alt={alt} fetchPriority={fetchPriority} onLoad={event => { const { naturalWidth, naturalHeight } = event.currentTarget; if (naturalWidth > 0 && naturalHeight > 0) setImageRatio({ url: imageUrl, ratio: naturalWidth / naturalHeight }) }} onError={() => setFailedUrl(imageUrl)} />
    </span>
  )
}
