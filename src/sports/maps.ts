// Directions to a gym. Addresses come built in for GMC and the away gyms on the schedule,
// and sponsors can add or replace any of them in Settings. A venue with no address still
// opens maps, searching for its name in South Carolina.

// Looked up Dec 7, 2026 from each school's or venue's own site, or the NCES school search.
// Keys match the venue names on the athletics schedule. Golf venues the schedule names only
// by school (Blue Ridge, Travelers Rest, Southside Christian, Greenville County), Veritas
// Academy, Newberry and the city-only meets are left out until someone confirms them.
export const KNOWN_ADDRESSES: Record<string, string> = {
  GMC: '138 West McElhaney Road, Taylors, SC 29687',
  'Asheville High School': 'Asheville High School, 419 McDowell St, Asheville, NC 28803',
  BMC: 'Brashier Middle College, 1830 W Georgia Rd, Simpsonville, SC 29680',
  'Boiling Springs': 'Boiling Springs High School, 2251 Old Furnace Rd, Boiling Springs, SC 29316',
  Byrnes: 'James F. Byrnes High School, 150 E Main St, Duncan, SC 29334',
  Carolina: 'Carolina High School and Academy, 2725 Anderson Rd, Greenville, SC 29611',
  Chapman: 'Chapman High School, 1420 Compton Bridge Rd, Inman, SC 29349',
  'Cherokee Valley': 'Cherokee Valley Golf Club, 450 Cherokee Valley Way, Travelers Rest, SC 29690',
  Chesnee: 'Chesnee High School, 795 S Alabama Ave, Chesnee, SC 29323',
  Clinton: 'Clinton High School, 18132 Highway 72 E, Clinton, SC 29325',
  'Devenger Pool': 'Devenger Place Pool, 302 Paddock Dr, Greer, SC 29650',
  Eastside: 'Greer Golf, 2299 Gap Creek Rd, Greer, SC 29651',
  Gaffney: 'Gaffney High School, 149 Twin Lake Rd, Gaffney, SC 29341',
  'Greenville County Aquatic Center': 'Greenville County Aquatic Complex, 2700 W Blue Ridge Dr, Greenville, SC 29611',
  Greer: 'Greer Golf, 2299 Gap Creek Rd, Greer, SC 29651',
  GTC: 'Greenville Technical Charter High School, 506 S Pleasantburg Dr, Greenville, SC 29607',
  HPA: 'High Point Academy, 6655 Pottery Rd, Spartanburg, SC 29303',
  'JL Mann': 'J. L. Mann High School, 160 Fairforest Way, Greenville, SC 29607',
  Landrum: 'Landrum High School, 18818 Asheville Hwy, Campobello, SC 29322',
  Laurens: 'Laurens District 55 High School, 5058 Highway 76 W, Laurens, SC 29360',
  Liberty: 'Liberty High School, 124 Red Devil Dr, Liberty, SC 29657',
  'Links of Tryon': 'Links O’Tryon, 11250 New Cut Rd, Campobello, SC 29322',
  MVP: 'Mountain View Prep, 895 Springfield Rd, Spartanburg, SC 29303',
  'North Charleston Aquatic Center': 'North Charleston Aquatic Center, 8610 Patriot Blvd, North Charleston, SC 29420',
  Palmetto: 'Palmetto High School, 804 N Hamilton St, Williamston, SC 29697',
  Powdersville: 'Powdersville High School, 145 Hood Rd, Greenville, SC 29611',
  SSC: 'Southside Christian School, 2211 Woodruff Rd, Simpsonville, SC 29681',
  Spartanburg: 'Spartanburg High School, 2250 E Main St, Spartanburg, SC 29307',
  'Spaulding Farm Pool': 'Spaulding Farm Pool, 100 Spaulding Farm Rd, Greenville, SC 29615',
  USC: 'Carolina Natatorium, Wheat St, Columbia, SC 29208',
  Woodmont: 'Woodmont High School, 2831 W Georgia Rd, Piedmont, SC 29673',
  Woodruff: 'Woodruff High School, 710 Cross Anchor Rd, Woodruff, SC 29388',
}

export type Place = { label: string; query: string; exact: boolean }

export function placeFor(venue: string, saved: Record<string, string> | undefined): Place | null {
  const name = venue.trim()
  if (!name || /not listed/i.test(name)) return null
  // A sponsor's saved address wins over a built-in one, whatever the capitals.
  const find = (list: Record<string, string>) => list[Object.keys(list).find((k) => k.toLowerCase() === name.toLowerCase()) ?? '']?.trim() ?? ''
  const address = find(saved ?? {}) || find(KNOWN_ADDRESSES)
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
