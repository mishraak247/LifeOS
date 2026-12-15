import { getSchema, type JSONContent } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import { TaskList, TaskItem } from '@tiptap/extension-list'
import { TableKit } from '@tiptap/extension-table'
import { z } from 'zod'

export function safeLink(url: string) {
  try {
    return /^https?:\/\//i.test(url) && !!new URL(url).hostname
  } catch {
    return false
  }
}
export const textExtensions = [
  StarterKit.configure({
    link: {
      openOnClick: false,
      autolink: false,
      linkOnPaste: false,
      isAllowedUri: safeLink,
    },
  }),
  TaskList,
  TaskItem.configure({ nested: true }),
  TableKit,
]
const schema = getSchema([...textExtensions, Image])
export function checkDocument(doc: JSONContent) {
  const images: string[] = []
  let count = 0
  function visit(n: JSONContent, depth: number) {
    if (++count > 20000 || depth > 40) throw Error('Document too complex.')
    if (n.type === 'image') images.push(z.uuid().parse(n.attrs?.src))
    for (const m of n.marks ?? [])
      if (
        m.type === 'link' &&
        (!safeLink(m.attrs?.href) ||
          m.attrs?.target !== '_blank' ||
          m.attrs?.rel !== 'noopener noreferrer nofollow')
      )
        throw Error('Invalid link.')
    if (n.type === 'heading' && ![1, 2, 3, 4, 5, 6].includes(n.attrs?.level)) throw Error('Invalid heading.')
    if (n.type === 'tableCell' || n.type === 'tableHeader') {
      for (const key of ['colspan', 'rowspan']) z.int().positive().max(100).parse(n.attrs?.[key])
      if (n.attrs?.colwidth != null) z.array(z.int().positive().max(5000)).max(100).parse(n.attrs.colwidth)
    }
    if (n.attrs)
      for (const [key, v] of Object.entries(n.attrs))
        if (key !== 'colwidth' && v !== null && typeof v === 'object') throw Error('Invalid attribute.')
    n.content?.forEach((c) => visit(c, depth + 1))
  }
  visit(doc, 0)
  const root = schema.nodeFromJSON(doc)
  if (root.type !== schema.topNodeType) throw Error('Invalid document.')
  root.check()
  return { images, text: root.textBetween(0, root.content.size, ' ') }
}
