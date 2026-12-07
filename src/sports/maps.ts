// Directions to a gym. Addresses live in Settings (sponsors add them), with GMC built in.
// A venue with no saved address still opens maps, searching for its name in South Carolina.

export const HOME_ADDRESSES: Record<string, string> = {
  GMC: '138 West McElhaney Road, Taylors, SC 29687',
}

export type Place = { label: string; query: string; exact: boolean }

export function placeFor(venue: string, saved: Record<string, string> | undefined): Place | null {
  const name = venue.trim()
  if (!name || /not listed/i.test(name)) return null
  const all = { ...HOME_ADDRESSES, ...(saved ?? {}) }
  const key = Object.keys(all).find((k) => k.toLowerCase() === name.toLowerCase())
  const address = key ? all[key].trim() : ''
  return address ? { label: name, query: address, exact: true } : { label: name, query: `${name}, SC`, exact: false }
}

export type MapApp = 'apple' | 'google' | 'waze'

export const MAP_APPS: { app: MapApp; name: string }[] = [
  { app: 'apple', name: 'Apple Maps' },
  { app: 'google', name: 'Google Maps' },
  { app: 'waze', name: 'Waze' },
]

// Universal links: each opens the app when it's installed and the website when it isn't.
export function mapUrl(app: MapApp, query: string): string {
  const q = encodeURIComponent(query)
  if (app === 'apple') return `https://maps.apple.com/?q=${q}`
  if (app === 'google') return `https://www.google.com/maps/search/?api=1&query=${q}`
  return `https://waze.com/ul?q=${q}&navigate=yes`
}
