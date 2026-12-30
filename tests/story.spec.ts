import { AxeBuilder } from "@axe-core/playwright"
import { expect, expectNoSideways, open, test } from "./open"

test.describe("the story as a page to read", () => {
  test.beforeEach(({ page }) => open(page, "/?view=page"))

  test("tells every year, and says which one is missing", async ({ page }) => {
    await expect(page).toHaveTitle("Tarangini Packaging, told from its filings")
    const story = page.locator("#story")
    for (const text of ["₹18.4 lakh", "₹8.91 lakhs crores", "₹11.25 crore", "This page is missing."])
      await expect(story).toContainText(text)
    await expectNoSideways(page)
  })

  test("shows every problem in the data, and leads back to its year", async ({ page }) => {
    const checks = page.locator("#checks")
    await expect(checks.getByRole("listitem")).toHaveCount(11)
    const wrongUnit = checks.getByRole("listitem").filter({ hasText: "8.91 lakhs" })
    await expect(wrongUnit).toContainText("₹8.91 crore")
    await wrongUnit.getByRole("button", { name: "See 2023-24 in the story" }).click()
    await expect(page.locator("[id='2023-24']")).toBeInViewport()
  })

  test("finds a filing, and shows it exactly as it was filed", async ({ page }) => {
    await page.getByLabel("Search the filings").fill("s1239")
    await expect(page.locator("#filings tbody tr")).toHaveCount(1)
    await page.getByRole("button", { name: "S1239" }).click()
    const slip = page.getByRole("dialog")
    await expect(slip).toContainText("Revenue8.91")
    await expect(slip).toContainText("Unitlakhs")
    await page.keyboard.press("Escape")
    await expect(slip).toBeHidden()
    await expect(page.getByRole("button", { name: "S1239" })).toBeFocused()

    await page.getByLabel("Search the filings").fill("no such thing")
    await page.getByRole("button", { name: /^Show all/ }).click()
    await expect(page.locator("#filings tbody tr")).toHaveCount(19)
  })

  test("can be used by everyone", async ({ page }) => {
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    await page.getByRole("button", { name: "S1239" }).click()
    await expect(page.getByRole("dialog")).toBeVisible()
    await page.waitForTimeout(500) // the filing slides in
    expect((await new AxeBuilder({ page }).include("[role=dialog]").analyze()).violations).toEqual([])
  })
})

test.describe("on the smallest phone", () => {
  test.use({ viewport: { width: 320, height: 568 } })
  for (const file of ["", "&file=long"])
    test(`fits the screen${file && ", also with very long names"}`, async ({ page }) => {
      await open(page, `/?view=page${file}`)
      await expectNoSideways(page)
    })
})
