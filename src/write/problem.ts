import { MOST_FILINGS, type Problem } from "@/read/read"
import { nameOf } from "./notes"
import { capital, indian, number } from "./words"

/** What the page says when a file has no story in it. */
export interface Trouble {
  title: string
  text: string
  /** The first few things that are wrong, for someone who wants to repair the file. */
  details: string[]
}

/** A file of the reader's own is only kept in the tab where it was opened. */
export const FILE_GONE: Trouble = {
  title: "That book isn’t here any more.",
  text: "A file that you open is only kept in its own tab, on your own device. Please open it again.",
  details: [],
}

export function writeProblem(p: Problem): Trouble {
  switch (p.kind) {
    case "empty":
      return {
        title: "This book is empty.",
        text: "The file opened, but there are no filings in it.",
        details: [],
      }
    case "not json":
      return p.cutShort
        ? {
            title: "This book stops half way.",
            text: `The file ends in the middle of line ${indian(p.line)}. It may not have finished saving or downloading.`,
            details: [],
          }
        : {
            title: "We can’t read this book.",
            text: `Something is wrong on line ${indian(p.line)}. A filings file is written as JSON, and this one isn’t.`,
            details: [],
          }
    case "no list":
      return {
        title: "This isn’t a book of filings.",
        text: "The file opened, but it has no list called “filings”.",
        details: [],
      }
    case "all unread":
      return {
        title: "We can’t read these pages.",
        text:
          p.unread.length === 1
            ? "There is one entry in this file, and it couldn’t be read as a filing."
            : `There are ${number(p.unread.length)} entries in this file, but not one could be read as a filing.`,
        details: p.unread.slice(0, 5).map((f) => `${nameOf(f)}: ${f.why}`),
      }
    case "too many":
      return {
        title: "This book is too long.",
        text: `It has ${indian(p.count)} filings. This page can tell a story from up to ${indian(MOST_FILINGS)}.`,
        details: [],
      }
    case "no accounts":
      return {
        title: "This book has no figures.",
        text: `${p.count === 1 ? "The one filing in it isn’t accounts" : `${capital(number(p.count))} filings opened, but none of them are accounts`}. Without accounts there is no revenue or profit to tell a story about.`,
        details: [],
      }
  }
}
