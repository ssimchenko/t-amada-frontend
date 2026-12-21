/** Optimize Unsplash images without changing URLs from other providers. */
export function optimizedImageUrl(source: string, width: number): string {
  try {
    const url = new URL(source)
    if (url.protocol !== 'https:' || url.hostname !== 'images.unsplash.com') return source
    url.searchParams.delete('auto')
    url.searchParams.set('fm', 'webp')
    url.searchParams.set('fit', 'crop')
    url.searchParams.set('w', String(width))
    url.searchParams.set('q', '75')
    return url.toString()
  } catch {
    return source
  }
}
