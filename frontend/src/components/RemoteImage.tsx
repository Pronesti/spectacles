import { useState } from 'react'
import type { ReactNode } from 'react'
const trusted = (url: string | null | undefined): url is string => typeof url === 'string' && url.startsWith('https://')
export function RemoteImage({ url, className, fallback = null }: { url: string | null | undefined; className?: string; fallback?: ReactNode }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  if (!trusted(url) || failedUrl === url) return <>{fallback}</>
  return <img className={className} src={url} alt="" loading="lazy" onError={() => setFailedUrl(url)} />
}
export function ConcertPhoto({ imageUrl, fallbackSrc, alt, fallbackAlt, fetchPriority }: { imageUrl: string | null; fallbackSrc: string; alt: string; fallbackAlt: string; fetchPriority?: 'high' | 'low' | 'auto' }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const artist = trusted(imageUrl) && failedUrl !== imageUrl
  return <img className={artist ? 'artist-photo' : undefined} src={artist ? imageUrl : fallbackSrc} alt={artist ? alt : fallbackAlt} fetchPriority={fetchPriority} onError={() => { if (artist) setFailedUrl(imageUrl) }} />
}
