import type { CollectionArtist, Concert } from './domain.ts'
export function lineupImages(concert: Concert, artists: CollectionArtist[] | undefined): (string | null)[] {
  const images = new Map((artists ?? []).map(artist => [artist.id, artist.imageUrl]))
  return concert.artists.map((_, index) => {
    const id = concert.catalog?.artistIds[index]
    return id ? images.get(id) ?? null : null
  })
}
export const concertImage = (concert: Concert, artists: CollectionArtist[] | undefined): string | null => lineupImages(concert, artists).find(url => url !== null) ?? null
export const croppedShare = (imageRatio: number, slotRatio: number): number => 1 - Math.min(imageRatio / slotRatio, slotRatio / imageRatio)
