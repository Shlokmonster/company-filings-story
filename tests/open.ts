import { expect, test as base, type Page } from "@playwright/test"

/** Playwright's own test, but an error on the page fails it too. */
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))
    page.on("console", (message) => message.type() === "error" && errors.push(message.text()))
    await use(page)
    expect(errors, "errors on the page").toEqual([])
  },
})
export { expect }

/** Opens a link, and waits until the loader has gone. */
export async function open(page: Page, link: string) {
  await page.goto(link)
  await expect(page.locator("#loader")).toHaveCount(0, { timeout: 30_000 })
}

/** Nothing may stick out at the side, or a phone can be pushed around. */
export async function expectNoSideways(page: Page) {
  const wider = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  expect(wider, "pixels that stick out at the side").toBeLessThanOrEqual(0)
}
