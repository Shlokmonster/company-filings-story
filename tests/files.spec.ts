import { AxeBuilder } from "@axe-core/playwright"
import { readFileSync } from "node:fs"
import { expect, expectNoSideways, open, test } from "./open"

const sample = (name: string) => readFileSync(`public/samples/${name}.json`)

test.describe("a sample", () => {
  test("of another company gets its own story", async ({ page }) => {
    await open(page, "/?view=page&file=another")
    await expect(page).toHaveTitle("Neelam Coffee Works, told from its filings")
    await expect(page.getByText("A made-up company.").first()).toBeVisible()
    await page.getByRole("link", { name: "Back to Tarangini Packaging" }).first().click()
    await expect(page).toHaveTitle("Tarangini Packaging, told from its filings")
  })

  test("with 45 years and 360 filings is shown in parts", async ({ page }) => {
    await open(page, "/?file=long")
    await expect(page.locator("canvas")).toHaveCount(0) // far too long for the book
    await expect(page.getByRole("heading", { name: "All 360 filings" })).toBeAttached()
    await expect(page.locator("#filings tbody tr")).toHaveCount(100)
    await page.getByRole("button", { name: "Show 100 more" }).click()
    await expect(page.locator("#filings tbody tr")).toHaveCount(200)
    await expectNoSideways(page)
  })

  test("with filings that can't be read says which, and why", async ({ page }) => {
    await open(page, "/?view=page&file=messy")
    const note = page.locator("#checks li").filter({ hasText: "Four filings couldn’t be read" })
    await expect(note).toContainText("The unit isn’t rupees, lakhs or crores.")
    await expect(note).toContainText("“2021-13-40” isn’t a date on the calendar.")
  })
})

test.describe("a file without a story", () => {
  for (const [name, title] of [
    ["broken", "This book stops half way."],
    ["empty", "This book is empty."],
    ["mine", "That book isn’t here any more."], // the tab that held it has been closed
  ])
    test(`gets a page that says what is wrong: ${name}`, async ({ page }) => {
      await open(page, `/?file=${name}`)
      await expect(page.getByRole("heading", { name: title })).toBeVisible()
      await expect(page.getByText("Open a filings file")).toBeVisible()
      await expectNoSideways(page)
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    })
})

test.describe("your own file", () => {
  test.beforeEach(({ page }) => open(page, "/?view=page"))

  test("tells its story, also after a reload", async ({ page }) => {
    await page
      .getByLabel("Open a filings file")
      .setInputFiles({ name: "coffee.json", mimeType: "application/json", buffer: sample("another") })
    await expect(page).toHaveTitle("Neelam Coffee Works, told from its filings")
    await expect(page.getByText("Told from coffee.json.")).toBeAttached()
    await page.reload()
    await expect(page).toHaveTitle("Neelam Coffee Works, told from its filings")
  })

  test("that is something else gets a clear answer", async ({ page }) => {
    await page
      .getByLabel("Open a filings file")
      .setInputFiles({ name: "photo.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") })
    await expect(page.getByRole("heading", { name: "We can’t read this book." })).toBeVisible()
  })

  test("that is too large is refused at once", async ({ page }) => {
    await page.getByLabel("Open a filings file").setInputFiles({
      name: "large.json",
      mimeType: "application/json",
      buffer: Buffer.alloc(3_000_000, " "),
    })
    await expect(page.getByRole("alert")).toHaveText(
      "This file is 3 MB. This page can open files of up to 2 MB.",
    )
  })
})
