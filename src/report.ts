/**
 * The shared shape of everything ripen prints: two space indented section headings with four space
 * label/value rows under them. Both `ripen check` and the guided flow render through here so their
 * output cannot drift apart.
 */

export type Row = readonly [label: string, value: string]

export const rows = (entries: ReadonlyArray<Row>) => {
  const width = entries.reduce((max, [label]) => Math.max(max, label.length), 0)

  return entries.map(([label, value]) => `    ${label.padEnd(width)}  ${value}\n`).join('')
}

export const section = (title: string, entries: ReadonlyArray<Row>) =>
  `\n  ${title}\n${rows(entries)}`

/** A section whose body is prose or bullets rather than label/value pairs. */
export const listing = (title: string, items: ReadonlyArray<string>) =>
  `\n  ${title}\n${items.map((item) => `    ${item}\n`).join('')}`

/** A standalone line, used to explain what a question is protecting against before asking it. */
export const note = (text: string) => `\n  ${text}\n`

/** Greedy word wrap, indented to match {@link section} bodies. */
export const wrap = (text: string, columns: number) => {
  const width = Math.max(72, Math.min(columns, 96) - 4)
  const lines: Array<string> = []

  for (const word of text.split(/\s+/)) {
    const last = lines[lines.length - 1]

    if (last === undefined || `${last} ${word}`.length > width) {
      lines.push(word)
    } else {
      lines[lines.length - 1] = `${last} ${word}`
    }
  }

  return lines.map((line) => `    ${line}\n`).join('')
}
