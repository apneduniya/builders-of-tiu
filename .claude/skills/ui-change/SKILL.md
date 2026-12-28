---
name: ui-change
description: Use for any change to how the Builders of TIU site looks or reads - a component, a card, an icon, a link, a page, a section to "improve", copy on a page. Finds the shared part, the siblings and the words to cut before editing, and checks the result against the house rules.
---

# Changing how the site looks or reads

1. **Read the place.** Open the component, its CSS in `web/src/app/pixel.css` or the feature's own `.css`, and `git grep -n` its class and component names. Read the section of `DESIGN.md` under "Current system" about it: `grep -n "<word>" DESIGN.md`, not the whole file.
2. **List the siblings.** Everywhere else the same thing shows: a person's name (feed, search, board, side panels, profile, project pages), a switch or chip (board, Activity, settings), a link to another site. They change together, or you say why one doesn't.
3. **Decide what goes.** For "improve this", list every fact the section says, and beside each one where else the page says it. Read the whole page's file for that, not only the section. A fact with a second home loses this one: a box that sums up the section below it ("best at", "full marks in") is a repeat, however it is drawn. Also cut what is always the same (a bar that is always full), what a drawing already shows, and anything that puts the person in a bad light. If nothing is left, the section goes. Then draw what is left; don't replace a cut sentence with a new one.
4. **Use the parts.** Photos: `<Avatar>`, and check its shape. Icons: `web/src/components/pixel/`. Colours: `--px-*`. No new control unless it was asked for.
5. **Check your own diff** before you finish:
   ```sh
   cd web && bun run house      # what the house rules catch in your changes
   bunx biome check <files you changed>
   ```
   Fix what it lists, or say in the reply why it is right here.
6. **Reply** in a few lines: what changed, what you cut and where it still shows, which siblings changed with it, what you left alone.
