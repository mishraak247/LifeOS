import type { Note } from '../../db/living'
export const templates: Record<string, string[]> = {
  'Blank note': [],
  'Daily journal': ['What stands out today?', 'One thing to carry into tomorrow'],
  'Weekly review': ['Moments worth keeping', 'Loose ends', 'Next week’s priorities'],
  'Meeting notes': ['People and purpose', 'Decisions', 'Actions and owners'],
  Brainstorming: ['Question', 'Possibilities', 'Smallest experiment'],
  'Project planning': ['Outcome', 'Milestones', 'Risks and next steps'],
  'Gratitude journal': ['Something I noticed', 'Someone to thank', 'A small kindness'],
  'Personal goals': ['What I want to change', 'Why now?', 'First step', 'How I’ll measure progress'],
  'Reading notes': ['Book and author', 'Ideas in my own words', 'Questions to revisit'],
}
export function makeNote(template: string, folder?: string): Note {
  const prompts = templates[template]!
  return {
    id: crypto.randomUUID(),
    title: prompts.length ? template : '',
    folder,
    pinned: false,
    favorite: false,
    trash: false,
    tags: '',
    updated: new Date().toISOString(),
    doc: {
      type: 'doc',
      content: prompts.length
        ? prompts.flatMap((text) => [
            {
              type: 'heading',
              attrs: { level: 2 },
              content: [{ type: 'text', text }],
            },
            { type: 'paragraph' },
          ])
        : [{ type: 'paragraph' }],
    },
  }
}
