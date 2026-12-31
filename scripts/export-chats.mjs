/**
 * Copies the chats behind this project out of Claude Code's own log, word for word. Run it with: npm run chats
 *
 * Claude Code keeps every chat in ~/.claude/projects/<folder>/<id>.jsonl, with one entry per line. This script
 * only picks entries and puts headings between them. It never changes a message. It leaves out the code and
 * output of each step, and what Claude Code adds by itself. It only works on the computer the chats were on.
 */
import { createReadStream, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"
import { createInterface } from "node:readline"
import { fileURLToPath } from "node:url"

const CHATS = [
  {
    id: "fcb560d8-e3d4-4267-9c9d-fece6b64475c",
    name: "company-story",
    title: "Chat: research, mockups, the plan and the real build",
  },
]
const ABOUT = [
  "Copied from Claude Code's own log by [`npm run chats`](../scripts/export-chats.mjs). Every message, reply and plan is complete and word for word, typing mistakes included.",
  "Each step Claude took in between is one line under “steps”, without its code and output. “Note” marks a short comment that the log only keeps in a shortened form. Claude's thinking isn't in the log, and what Claude Code adds by itself is left out.",
]
const SHORTENED =
  "Here Claude Code replaced its own memory of the chat with a summary. Nothing is missing from this file."

const OUT = fileURLToPath(new URL("../ai-chats/", import.meta.url))
const LOGS = join(homedir(), ".claude", "projects")

// ---------------------------------------------------------------- reading the log

const logOf = (id) => {
  const found = readdirSync(LOGS).map((folder) => join(LOGS, folder, `${id}.jsonl`))
  const log = found.find((path) => existsSync(path))
  if (!log) throw new Error(`The log of chat ${id} is not on this computer`)
  return log
}

/** Typed by the person, or sent with a button in the plan's sidebar. */
const isTyped = (origin) => origin?.kind === "human" || origin?.asUser === true
const blocksOf = (content) => (typeof content === "string" ? [{ type: "text", text: content }] : content)
const textOf = (blocks) =>
  blocks
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\n")

/** Everything in one entry of the log that belongs in the file, in order. */
function itemsOf({ type, message, attachment, timestamp, origin, isMeta, isSidechain, isCompactSummary }) {
  if (isMeta || isSidechain) return []
  if (isCompactSummary) return [{ kind: "note", text: SHORTENED }]

  if (type === "user") {
    const blocks = blocksOf(message.content)
    const text = textOf(blocks)
    if (isTyped(origin)) return [{ kind: "user", text, timestamp, images: imagesOf(blocks) }]
    const command = /<(?:command-name|bash-input)>(.+?)<\//s.exec(text)
    const answer = /<local-command-stdout>(.+?)<\/local-command-stdout>/s.exec(text)
    if (command) return [{ kind: "note", text: `The user ran ${command[1]}` }]
    if (answer || text.startsWith("[Request interrupted"))
      return [{ kind: "note", text: answer?.[1] ?? text }]
  }
  // typed while Claude was still working
  if (attachment?.type === "queued_command" && isTyped(attachment.origin)) {
    const blocks = blocksOf(attachment.prompt)
    return [{ kind: "user", text: textOf(blocks), timestamp, images: imagesOf(blocks) }]
  }
  if (type === "assistant") return message.content.flatMap((block) => partOf(block, message.model))
  return []
}

const imagesOf = (blocks) => blocks.filter((block) => block.type === "image").map((block) => block.source)

/** One piece of an answer: words, a short note between two steps, or a step. */
function partOf({ type, text, thinking, name, input }, model) {
  // Claude Code writes messages such as "Connection lost" in Claude's place
  if (type === "text") return { kind: model === "<synthetic>" ? "note" : "reply", text }
  if (type === "thinking" && thinking.trim()) return { kind: "aside", text: thinking }
  if (type !== "tool_use") return []

  const { file_path: path, content, old_string: before, new_string: after } = input
  if (path?.includes("/.claude/plans/") && name === "Write") return { kind: "plan", text: content }
  if (path?.includes("/.claude/plans/") && name === "Edit") return { kind: "change", text: [before, after] }
  const { description, query, url, skill, title, summary, topic, command } = input
  const about = description ?? path ?? query ?? url ?? skill ?? title ?? summary ?? topic ?? command ?? ""
  const short = about.replace(/^.*\/scratchpad\//, "scratchpad/").replaceAll(homedir(), "~")
  return { kind: "step", text: `${name.replace(/^mcp__(.+)__/, "$1: ")}  ${short.split("\n")[0]}`.trim() }
}

// ---------------------------------------------------------------- writing the file

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
})
/** Two spaces at the end of a line keep the line breaks as they were typed. */
const asTyped = (text) =>
  text
    .replace(/<pasted_content id="\w+">/g, "*[pasted text]*")
    .replace(/<\/pasted_content id="\w+">/g, "*[end of the pasted text]*")
    .trim()
    .replace(/(\S)\n(?=.)/g, "$1  \n")
const asQuote = (text) => text.trim().replace(/^/gm, "> ")

async function exportChat({ id, name, title, from = "", note }) {
  const parts = [
    `# ${title}`,
    ...ABOUT,
    note,
    `Times are Indian time. Copied on ${clock.format(new Date())}.`,
  ]
  let messages = 0
  let claudeSpeaks = false
  let steps = []

  const finishSteps = () => {
    if (!steps.length) return
    const label = steps.length === 1 ? "1 step" : `${steps.length} steps`
    parts.push(
      `<details><summary>${label}</summary>\n\n\`\`\`text\n${steps.join("\n")}\n\`\`\`\n\n</details>`,
    )
    steps = []
  }
  const add = ({ kind, text, timestamp, images }) => {
    if (kind === "user") {
      finishSteps()
      claudeSpeaks = false
      parts.push(`## User ${++messages} · ${clock.format(new Date(timestamp))}`, asTyped(text))
      images.forEach(({ data, media_type: type }, i) => {
        const file = `images/${name}-${messages}-${i + 1}.${type.split("/")[1]}`
        writeFileSync(join(OUT, file), Buffer.from(data, "base64"))
        parts.push(`![Picture ${i + 1} attached to this message](${file})`)
      })
      return
    }
    if (kind !== "note" && !claudeSpeaks) {
      finishSteps()
      claudeSpeaks = true
      parts.push("## Claude")
    }
    if (kind === "step") return steps.push(text)
    finishSteps()
    if (kind === "reply") parts.push(text.trim())
    if (kind === "aside") parts.push(`*Note:* ${text.trim()}`)
    if (kind === "note") parts.push(`*${text.trim()}*`)
    if (kind === "plan") parts.push("**Plan, shown next to the chat:**", asQuote(text))
    if (kind === "change")
      parts.push("**Changed in the plan, from:**", asQuote(text[0]), "**to:**", asQuote(text[1]))
  }

  let unreadable = false
  for await (const line of createInterface({ input: createReadStream(logOf(id)) })) {
    // the last line may still be half written while the chat goes on, but no other line
    if (unreadable) throw new Error(`The log of chat ${id} has a line that can't be read`)
    try {
      const entry = JSON.parse(line)
      if ((entry.timestamp ?? "") >= from) itemsOf(entry).forEach(add)
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
      unreadable = true
    }
  }
  finishSteps()
  writeFileSync(join(OUT, `${name}.md`), parts.filter(Boolean).join("\n\n") + "\n")
  console.log(`ai-chats/${name}.md: ${messages} messages from the user`)
}

mkdirSync(join(OUT, "images"), { recursive: true })
await Promise.all(CHATS.map(exportChat))
