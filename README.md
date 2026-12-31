# A company's story

One company's filings, told as a book. The wider the ink runs, the more the company sold. The gold inside it is profit, and red is loss. A green pen corrects the papers where they can't be right, and always says why.

![Three moments of the book: the ink of 2018-19, the green pen that turns lakhs into crores in 2023-24, and the folded page that stands as a chart](docs/story.jpg)

## Try it

| Add this to the address | What you see                                                                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| nothing                 | The 3D book                                                                                                                          |
| `?view=page`            | The same story as a plain page. A computer without a graphics chip gets it by itself, and so does anyone who asked for less movement |
| `?file=another`         | Another company, with its own story                                                                                                  |
| `?file=long`            | 45 years and 360 filings                                                                                                             |
| `?file=messy`           | Filings that can't be read, and a wrong unit                                                                                         |
| `?file=broken`          | Half a file                                                                                                                          |
| `?file=empty`           | An empty file                                                                                                                        |

The button "Open a filings file", under the list of filings, opens a file of your own. It stays on your device.

## Run it

You need Node 22 or newer.

```
npm install
npm run dev        # work on it
npm run check      # formatting, types, and the tests of the rules
npm run test:page  # the finished page in Chrome, as a laptop and as a phone
npm run build      # the finished files, in dist/
```

GitHub runs all the tests again after every push, and Netlify builds the page.

## How it works

A filings file goes one way through five steps. Each step has its own folder, and [`src/tell.ts`](src/tell.ts) shows the whole path on one screen.

| Step     | Folder                   | What it does                                                                                                                              |
| -------- | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Read  | [`src/read`](src/read)   | Checks every filing against what its form must have. A filing that can't be read is kept, with the reason. All money becomes whole rupees |
| 2. Check | [`src/check`](src/check) | Eleven small rules look for problems, each in its own file. They only say what they found, and change nothing                             |
| 3. Clean | [`src/clean`](src/clean) | Makes one line per year. A figure is only changed when a finding from step 2 says so, so every change has a reason that the page can show |
| 4. Write | [`src/write`](src/write) | Turns the facts into sentences, stamps and notes. No company is known by name here                                                        |
| 5. Show  | [`src/show`](src/show)   | Draws the story, as a 3D book (`show/book`) or as a page to read (`show/reading`). Both get exactly the same story                        |

### One example, from the file to the page

Filing S1239 says that 2023-24 had a revenue of 8.91 lakhs.

1. **Read** turns it into ₹8,91,000.
2. **Check**: [`rules/wrong-unit.ts`](src/check/rules/wrong-unit.ts) sees ₹6.38 crore the year before and ₹11.25 crore the year after. This year is more than ten times smaller than both, and it fits between them when it is read as crores.
3. **Clean** uses ₹8.91 crore for the year, and keeps the filed figure next to it.
4. **Write** makes the two sentences around the pen, and the note under "Checks".
5. **Show**: the ink runs as thin as a thread until the green pen writes "crores". The chart, the note and the list of filings all use that same answer.

What could go wrong: if the last year had the wrong unit, there would be no year after it to confirm that. Then the page keeps the figure as filed and only warns.

## The problems in this file

| Problem                                    | Where                | What the page does                                                                              |
| ------------------------------------------ | -------------------- | ----------------------------------------------------------------------------------------------- |
| 2023-24 says lakhs and means crores        | S1239                | Reads it as crores, and shows the correction                                                    |
| 2021-22 was filed twice                    | S1166, S1171         | Uses the revised version                                                                        |
| One filing is in the file two times        | S1081                | Counts it once                                                                                  |
| Rupees, lakhs and crores are mixed         | all accounts         | Turns everything into rupees before comparing                                                   |
| One date starts with the day               | S1081                | 29/10/2019 can only be 29 October                                                               |
| The first year is under nine months long   | S1001, S1014         | Says so, and calls 2017-18 "its first full year"                                                |
| 2020-21 has no accounts                    | between S1129, S1166 | A torn-out page. Nothing is estimated                                                           |
| A loan was repaid before it was registered | S1102, S1190         | Says the date can't be right, and which month is likely                                         |
| Six annual returns are missing             | S1015, S1043, S1205  | Only says how many shareholders there were in the years that have one                           |
| 2019-20 accounts came in January           | S1129                | Doesn't call them late, because companies had three extra months for their meeting during Covid |
| Two filing numbers are out of order        | S1129, S1190         | Goes by the date, and says that either one could be wrong                                       |

The first six are settled by the papers themselves. The other five can't be, so the page says what is known and leaves it open.

## Choices

- **No server and no database.** It is one page with nothing to save, and a reader's own file never has to leave their device.
- **No AI on the page.** Every sentence comes from a rule with a test, so the same file always gives the same story.
- **The words are real text.** They lie on the drawing instead of being part of it, so they stay sharp, and a screen reader gets the whole story.
- **The plain page isn't a spare part.** It opens at once on computers that would need many seconds to draw the book, and it takes over when the book can't be shown.

## Known limits

- Two years in a row with the wrong unit can't be seen, because each makes the other one look right.
- The book has room for twelve years, one missing page and one correction. A file with more opens as the plain page.
- Profit can't be drawn wider than the ink it lies in, so a company that earned more than it sold looks as if the two were equal. The figures still say it.
- Extra time for late accounts is only known for 2019-20 and 2020-21.
- The story uses the eight kinds of filings in this file. Any other kind is listed, but not told.

The company and every figure are made up, and were provided by FileSure for this project. The page was built with Claude Code. The chat it was built in is in [`ai-chats/`](ai-chats), unedited, copied from its own log with `npm run chats`.
