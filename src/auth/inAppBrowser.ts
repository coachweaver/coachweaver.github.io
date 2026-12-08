// Apps like the Google app, Instagram or Snapchat open links in their own built-in browser.
// There a sign-in pop-up opens as a separate tab that can't hand the sign-in back, so the
// student gets stuck after the school's Microsoft sign-in page. We spot those browsers by the
// app's name in the browser's user agent and sign in on the same page instead.
const IN_APP = /\b(GSA|FBAN|FBAV|FB_IAB|Instagram|Snapchat|musical_ly|BytedanceWebview|LinkedInApp|Line|Twitter|Pinterest|Discord)\//i

export function isInAppBrowser(userAgent: string): boolean {
  return IN_APP.test(userAgent)
}
