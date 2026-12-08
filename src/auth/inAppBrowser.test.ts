import { describe, expect, it } from 'vitest'
import { isInAppBrowser } from './inAppBrowser'

const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)'

describe('isInAppBrowser', () => {
  it('spots the Google app on an iPhone', () => {
    expect(isInAppBrowser(`${iphone} GSA/342.0.698346302 Mobile/15E148 Safari/604.1`)).toBe(true)
  })
  it('spots Instagram and Snapchat', () => {
    expect(isInAppBrowser(`${iphone} Mobile/15E148 Instagram/360.0.0.30.109 (iPhone17,3; iOS 18_1)`)).toBe(true)
    expect(isInAppBrowser(`${iphone} Mobile/15E148 Snapchat/13.20.0.40 (like Safari/8618.1.15.10.17)`)).toBe(true)
  })
  it('leaves Safari and Chrome alone', () => {
    expect(isInAppBrowser(`${iphone} Version/18.1 Mobile/15E148 Safari/604.1`)).toBe(false)
    expect(isInAppBrowser(`${iphone} CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1`)).toBe(false)
    expect(isInAppBrowser('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36')).toBe(false)
  })
})
