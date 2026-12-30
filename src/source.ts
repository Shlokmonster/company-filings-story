import ours from "@/data/filings.json?raw"

/** Made-up files that anyone can try, to see what the page does with them. */
export const SAMPLES = [
  { id: "another", name: "Another company", about: "A coffee shop, with eight years of accounts" },
  { id: "long", name: "A very long file", about: "45 years and 360 filings" },
  { id: "messy", name: "A messy file", about: "Some of its filings can’t be read" },
  { id: "broken", name: "A broken file", about: "It stops half way through" },
  { id: "empty", name: "An empty file", about: "There is nothing in it" },
] as const

/** Where the filings on this page come from. */
export type Source = { from: "filesure" } | { from: "sample" } | { from: "reader"; name: string }

export interface Opened {
  source: Source
  /** What the file says. Null when the reader's own file isn't there any more. */
  text: string | null
}

/** The address says which file to tell: `?file=long` is a sample, and `?file=mine` is the reader's own. */
export async function openFilings(): Promise<Opened> {
  const asked = new URLSearchParams(location.search).get("file")
  if (asked === "mine") {
    const name = sessionStorage.getItem(KEPT.name) ?? "your file"
    return { source: { from: "reader", name }, text: sessionStorage.getItem(KEPT.text) }
  }
  const sample = SAMPLES.find((s) => s.id === asked)
  if (!sample) return { source: { from: "filesure" }, text: ours }

  const answer = await fetch(`/samples/${sample.id}.json`)
  if (!answer.ok) throw new Error(`The sample didn't arrive (${answer.status})`)
  return { source: { from: "sample" }, text: await answer.text() }
}

/** The names under which this tab keeps the reader's own file. It never leaves the device, and it's gone when the tab is closed. */
const KEPT = { name: "filings file name", text: "filings file text" }
/** Browsers keep about 5 MB for a page, and some of them count every letter as two. */
const MOST_MEGABYTES = 2

/** Starts the page again with the reader's own file. If that can't be done, it returns the reason. */
export async function openOwnFile(file: File): Promise<string | null> {
  const megabytes = file.size / 1e6
  if (megabytes > MOST_MEGABYTES)
    return `This file is ${+megabytes.toFixed(1)} MB. This page can open files of up to ${MOST_MEGABYTES} MB.`
  try {
    sessionStorage.setItem(KEPT.text, await file.text())
    sessionStorage.setItem(KEPT.name, file.name)
  } catch {
    return "Your browser didn’t let this page open the file. A private window can cause that."
  }
  const address = linkTo({ file: "mine" })
  if (location.search === address) location.reload()
  else location.assign(address)
  return null
}

/** A link to this page with another file, or with another way to show it. */
export function linkTo(change: { file?: string; view?: "book" | "page" }): string {
  const params = new URLSearchParams(location.search)
  if (change.file) params.set("file", change.file)
  if (change.view) params.set("view", change.view)
  return `?${params}`
}

/** What the page says about where its figures come from, on the cover and at the very end. */
export function aboutSource(source: Source): { cover: string; end: string } {
  switch (source.from) {
    case "filesure":
      return {
        cover: "A company’s story, told from its filings",
        end: "Sample company and figures provided by FileSure for this project.",
      }
    case "sample":
      return {
        cover: "A made-up company.",
        end: "This company and its figures are made up, to show what the page does with other filings.",
      }
    case "reader":
      return {
        cover: "Your own file.",
        end: `Told from ${shorten(source.name)}. The file stayed on your device and wasn’t sent anywhere.`,
      }
  }
}

/** Keeps the start and the end of a long file name. */
const shorten = (name: string) => (name.length > 26 ? `${name.slice(0, 14)}…${name.slice(-9)}` : name)
