# Frontend: Anti-Slop Rules

"Slop" means defaults that appear regardless of subject. The goal is choices made for this brief.

## Ground it in the subject

Before designing, name one concrete subject, the audience, and the primary job of the page. The subject's industry, materials, and vernacular are the source of distinctive choices. A clinic booking site, a streetwear catalog, and a developer CLI landing page must not look related.

If the user's brief pins down a visual direction, follow it exactly, even when it asks for something on the slop list below. The brief wins.

## The slop list (do not spend free choices on these)

Calibrate against these clusters of generic AI output:

1. Warm cream background (near #F4F1EA) + high-contrast serif display + terracotta or clay accent (near #D97757).
2. Near-black background + one acid-green or vermilion accent.
3. Broadsheet layout: hairline rules, zero border-radius, dense newspaper columns.
4. SaaS-card kit: content chopped into identical rounded cards, one radius everywhere, same soft grey shadow, gradient washes as decoration.
5. Template chrome regardless of subject:
   - tracked-out ALL-CAPS eyebrow above every heading
   - meta strings joined with middle dots (A · B · C)
   - labels like "WORD — fragment" with spaced em dash
   - tinted near-black (#0B0B0B, #111) instead of a real chosen dark
   - monospace face for small data labels
   - "→" appended to every link and button
6. Purple-to-blue gradient hero, glassmorphism everywhere, emoji as icons, three-column feature grid with icon + title + one line, centered hero + two buttons + trust logos.

All of these are legitimate when the subject calls for them. They are not defaults.

## Typography

- One or two families. If two, make them clearly distinct.
- Pick faces deliberately, not the ones you would reach for on any project (avoid reflexive Inter, Roboto, Space Grotesk, Playfair).
- Set a real type scale with intentional weights and spacing.
- Line length under 80 characters. Serif body gets slightly more line-height.
- Avoid: accenting a single word in a headline with italic or color, ALL CAPS labels, unnecessary labels above content.
- Use type as an active part of the layout when it is the headline.

## Structure is information

Borders, numbering, dividers, and labels must encode something about the content. Use 01 / 02 / 03 only if the content really is a sequence. Before adding a structural device, answer what it tells the reader.

## Motion

- Fade-and-slide-up on every section and hover lift on every card is the generic default. Skip it.
- One orchestrated moment (a page-load sequence or a single reveal) beats scattered effects.
- Motion that responds to user action (open, expand, confirm) is good because it shows what changed.
- Always respect `prefers-reduced-motion`.

## Hero

Open with the most characteristic thing in the subject's world: a headline, image, live demo, or interactive moment. Big number + small label + gradient accent is the default treatment, so only use it if it is truly best.

## Process

1. Write a compact token plan: 4-6 named hex colors, type roles, layout concept with ASCII wireframe, alignment (left, center, justified), and the one memorable element.
2. Review the plan against the slop list. If any part is what you would produce for any similar prompt, revise it and say what you changed.
3. Build. Watch CSS specificity so section and component classes do not cancel each other's padding or margin.
4. Critique: spend boldness in one place, keep the rest quiet, and cut one decoration before finishing.

## Copy

Words exist to help people use the thing.

- Write from the user's perspective in plain language, not system terms.
- Active voice. Buttons say what happens: "Simpan perubahan", not "Submit". Keep the same verb through the flow (button "Publikasikan" leads to toast "Terpublikasi").
- Errors say what went wrong and how to fix it, never vague, never apologetic.
- Empty states invite an action.
- Sentence case, no filler, no marketing fluff, no lorem ipsum when real content can be written.
- Match the language of the audience.

## Quality floor

Responsive down to 360px, visible focus states, keyboard navigable, labels on every input, alt text, contrast at least WCAG AA, loading and error states for every async action, no layout shift on image load (set dimensions).
