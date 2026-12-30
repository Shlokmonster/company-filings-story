import type { Story } from "@/write/story"
import { money } from "@/write/words"

/** The whole story in plain sentences, for people who listen to the page. The drawing says nothing to a screen reader. */
export function Spoken({ story }: { story: Story }) {
  const { opening, pages, hook } = story
  return (
    <div className="sr-only">
      <h1>Every business keeps a book. {hook}</h1>
      <p>
        {opening.label}. {opening.text}
      </p>
      {pages.map((page) => (
        <section key={page.id}>
          <h2>{page.name}</h2>
          {page.headline && <p>{page.headline}</p>}
          {page.figures && (
            <p>
              Revenue {money(page.figures.revenue)}. {page.result!.text}.
            </p>
          )}
          <p>{page.text}</p>
          {page.pen && <p>{page.pen.text}</p>}
          {page.margin && <p>{page.margin}</p>}
        </section>
      ))}
    </div>
  )
}
