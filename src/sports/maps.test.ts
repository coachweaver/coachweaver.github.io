import { describe, expect, it } from 'vitest'
import { mapUrl, placeFor } from './maps'

describe('maps', () => {
  it('knows the GMC gym without any settings', () => {
    expect(placeFor('GMC', undefined)).toEqual({ label: 'GMC', query: '138 West McElhaney Road, Taylors, SC 29687', exact: true })
    expect(placeFor('gmc', {})?.exact).toBe(true)
  })
  it('uses an address a sponsor saved, ignoring case', () => {
    expect(placeFor('Landrum', { landrum: '18 Redland Rd, Landrum, SC' })).toEqual({ label: 'Landrum', query: '18 Redland Rd, Landrum, SC', exact: true })
  })
  it('falls back to a search when no address is saved', () => {
    expect(placeFor('Newberry', {})).toEqual({ label: 'Newberry', query: 'Newberry, SC', exact: false })
    expect(placeFor('Newberry', { Newberry: '   ' })?.exact).toBe(false)
  })
  it('knows the away gyms on the schedule, and a saved address replaces a built-in one', () => {
    expect(placeFor('Woodruff', undefined)?.query).toBe('Woodruff High School, 710 Cross Anchor Rd, Woodruff, SC 29388')
    expect(placeFor('SSC', {})?.query).toContain('2211 Woodruff Rd')
    expect(placeFor('Landrum', { Landrum: 'Somewhere else' })?.query).toBe('Somewhere else')
  })
  it('has no place for a missing venue', () => {
    expect(placeFor('', {})).toBeNull()
    expect(placeFor('Venue not listed', {})).toBeNull()
  })
  it('builds a link for each app, with the address encoded', () => {
    const q = '138 West McElhaney Road, Taylors, SC 29687'
    expect(mapUrl('apple', q)).toBe('https://maps.apple.com/?q=138%20West%20McElhaney%20Road%2C%20Taylors%2C%20SC%2029687')
    expect(mapUrl('google', q)).toBe('https://www.google.com/maps/search/?api=1&query=138%20West%20McElhaney%20Road%2C%20Taylors%2C%20SC%2029687')
    expect(mapUrl('waze', q)).toBe('https://waze.com/ul?q=138%20West%20McElhaney%20Road%2C%20Taylors%2C%20SC%2029687&navigate=yes')
    expect(mapUrl('google', 'A & B')).toContain('A%20%26%20B')
  })
})
