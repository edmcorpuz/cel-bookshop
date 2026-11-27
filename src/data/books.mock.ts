import { PALETTE } from '../config'
import { rng } from './rng'

export interface Book {
  id: string
  title: string
  subtitle?: string
  author: string
  spineColor: string
  /** metres */
  height: number
  thickness: number
  depth: number
  /** page text; page 0 is rendered as the title page. Segments split by newlines: "# " chapter, "## " section, else paragraph */
  pages: string[]
}

const featured: Omit<Book, 'id' | 'spineColor' | 'height' | 'thickness' | 'depth'>[] = [
  {
    title: 'Forty Years in Circuits',
    author: 'About Dan Beaulieu',
    pages: [
      '',
      'Dan Beaulieu has spent more than forty years in printed circuit boards. Before co-founding D.B. Management Group over twenty years ago, he was the top sales executive at three PCB fabricators.',
      'Since then he has worked with close to two hundred companies across the industry on sales, marketing and strategy, and written hundreds of weekly columns on selling.',
      'D.B. Management Group, based in Waterville, Maine, recruits only for PCB, PCBA and EMS manufacturers: engineers, salespeople, quality and operations people, and executives.',
      "The LEGO buildings on top of this shelf are Dan's other craft. Same idea as recruiting, really: find the right piece and it clicks.",
      'Want to talk? Use "Contact Dan" at the top of the page to send an email, find DBMG on LinkedIn, or fill in the contact form at dbmgjobs.online.',
    ],
  },
  {
    title: 'The Lighthouse on Shelf Five',
    author: 'Marguerite Holloway',
    pages: [
      '',
      'Nobody remembered putting a lighthouse on top of the bookshelf, yet every evening at six it switched itself on. Its beam swept slowly over the travel guides, the cookbooks and the one shelf of poetry that nobody dusted.',
      'Dan said it was a wiring fault. Dan said a great many things. But when the beam passed over a book, that book was always the next one sold, and the customer always left smiling as if they had been expecting it.',
      'One wet Tuesday the beam stopped on a thin blue volume and stayed there. The shop held its breath. The bell over the door rang, and a girl in a yellow raincoat walked straight past the till to the shelf.',
      '"This one," she said, without looking. She had never been inside before. She paid in coins that were still warm from her pocket, and the lighthouse, satisfied, went back to sweeping.',
      'Later, locking up, Dan stood beneath it for a long time. Then he fetched a tiny brick from the drawer and added one more window to the lighthouse, just in case it needed to see further.',
    ],
  },
  {
    title: 'Two Bricks Wide',
    author: 'Daniel Okafor',
    pages: [
      '',
      'Every model starts with two bricks. You press them together and feel the click, and at that moment the thing you are building is already real. It is only very small.',
      'Start with the base plate. Decide where the door goes before anything else, because a house is mostly a promise about how you will come home.',
      'Walls go up in a running bond: each row offset from the last so the seams never line up. A wall with straight seams will hold, but it will not forgive you.',
      'Windows are where the light gets in, and also where the light gets out. Leave room for both. Put a lamp inside even if nobody will ever see it.',
      'When the roof is on, stop. There is always one more detail. There is also tea going cold, and a shop to open, and people waiting to be handed exactly the right book.',
    ],
  },
  {
    title: 'A Field Guide to Dust',
    author: 'Ines Varga',
    pages: [
      '',
      'Dust is not dirt. Dirt is the outside, uninvited. Dust is the inside, slowly arriving at itself: wool from scarves, paper from pages, a little of everyone who ever browsed.',
      'In morning light it hangs in columns, turning like small planets. Bookshops have the best dust because books shed the most thoughtful particles.',
      'Do not sweep it all. Leave a little on the top shelf, above the reach of feather dusters, where it can settle into a soft grey proof that time has been here and was comfortable.',
      'If you must clean, open a window first. Let the dust leave politely. It has, after all, been listening to every conversation you have ever had about books.',
    ],
  },
  {
    title: 'Teal & Mustard',
    author: 'Rosalind Achebe',
    pages: [
      '',
      'Some colours are friends. Teal and mustard met at a jumble sale in 1974, on a scarf, and have refused to be separated since.',
      'Put them on a book spine and people reach for it without knowing why. Put red between them and it starts an argument. Navy calms everyone down.',
      'This is not a book about design. It is a book about how things that should not match end up being the reason a room feels like home.',
      'Look at your shelf. Find the two spines that sit together and look happy. Leave them there. They have figured out something the rest of us are still working on.',
    ],
  },
  {
    title: 'The Night Shift of Small Things',
    author: 'Hollis Fenwick',
    pages: [
      '',
      'When the shop closes, the minifigure on top of the shelf takes off his tiny hat, wipes his brow, and begins his rounds.',
      'He checks the cottage chimney, straightens the shop sign, and knocks twice on the lighthouse door to make sure the keeper is awake. The keeper is always awake.',
      'Then he sits on the edge of the shelf, legs dangling, and looks down at the books. He cannot read them; his hands are the wrong shape for pages. But he likes knowing they are there.',
      'At dawn he puts his hat back on and stands very still. Dan arrives, unlocks the door, and says good morning to him. Neither of them mentions the night.',
    ],
  },
  {
    title: 'Index of Lost Bookmarks',
    author: 'P. A. Lindqvist',
    pages: [
      '',
      'A bus ticket, Lisbon, 1998, page 112 of a cookbook. A pressed clover, page 9 of a field guide that never got a page 10.',
      'A grocery list: eggs, string, something for Mum. A photograph of a dog, slightly blurred, used to mark the saddest chapter of a sad novel.',
      'A love letter folded into eighths, unsigned, between two pages of tax law. Nobody returned to collect it. We kept it in the drawer by the till.',
      'Every bookmark is a sentence the reader meant to finish. This index is for them, in case they come back. The pages are still waiting.',
    ],
  },
]

const adjectives = ['Quiet', 'Paper', 'Copper', 'Little', 'Northern', 'Hidden', 'Velvet', 'Clockwork', 'Borrowed', 'Salt', 'Lantern', 'Folded']
const nouns = ['Harbour', 'Orchard', 'Almanac', 'Atlas', 'Garden', 'Kettle', 'Compass', 'Tram', 'Archive', 'Lantern', 'Workshop', 'Ferry']
const forms = ['The {a} {n}', '{a} {n}s', 'A History of the {n}', 'Notes from the {a} {n}', 'The {n} Club', '{a} Weather']
const firsts = ['Ada', 'Bram', 'Cleo', 'Dev', 'Esme', 'Felix', 'Greta', 'Hugo', 'Iris', 'Jun', 'Kit', 'Lorna']
const lasts = ['Ashdown', 'Birch', 'Carrow', 'Delacroix', 'Ewing', 'Frost', 'Gale', 'Hart', 'Ivers', 'Juniper', 'Kestrel', 'Lowe']
const paragraphs = [
  'The kettle had been on for an hour before anybody noticed it was not plugged in. That was how the whole week went.',
  'She kept her maps folded the wrong way on purpose, so that every time she opened one the city rearranged itself a little.',
  'Rain on the shop window made the street look like a watercolour someone had left out overnight.',
  'He collected beginnings. First lines, first chapters, first chords. Endings, he said, belonged to other people.',
  'The tram rattled past at ten past every hour, and the teacups on the top shelf answered it in a thin, polite chorus.',
  'In the archive the boxes were labelled in three different handwritings, none of which agreed about what year it was.',
  'There is a particular silence a garden makes just before it rains. The bees know it. So did my grandmother.',
  'The ferry left at dawn whether or not anyone was on it. Most mornings, someone was. Most mornings, it was enough.',
  'We built the workshop out of a shed and an argument, and both are still standing.',
  'At the edge of the harbour the lanterns came on one by one, as though the town were counting itself before sleep.',
]

/** Fake catalogue: featured titles first, then generated volumes so every spine on the shelf opens. */
export function mockBooks(count = 18): Book[] {
  const r = rng(42)
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]
  const out: Book[] = []
  for (let i = 0; i < count; i++) {
    const f = featured[i]
    const title = f?.title ?? pick(forms).replace('{a}', pick(adjectives)).replace('{n}', pick(nouns))
    const pages = f?.pages ?? ['', ...Array.from({ length: 3 + Math.floor(r() * 4) }, () => `${pick(paragraphs)} ${pick(paragraphs)}`)]
    out.push({
      id: `book-${i}`,
      title,
      author: f?.author ?? `${pick(firsts)} ${pick(lasts)}`,
      spineColor: f ? PALETTE.spines[i % PALETTE.spines.length] : pick(PALETTE.spines),
      height: 0.22 + r() * 0.07,
      thickness: 0.04 + r() * 0.035,
      depth: 0.16 + r() * 0.05,
      pages,
    })
  }
  return out
}
