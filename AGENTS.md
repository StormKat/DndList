# DnD Character Sheet

## Project

- Repository: StormKat/DndList. Production: https://dnd5list.netlify.app/.
- The active character is Palych Karatau, a level 3 shadar-kai Paladin with the Oath of Vengeance, 27 maximum HP and AC 17.
- Edit `paladin-preview/` for the active website. `outputs/character-sheet.html` is an older, separate sheet; do not overwrite or deploy it by mistake.
- Netlify runs `node netlify/build-alden.mjs` and publishes generated `outputs/alden/`. Never edit generated output as the source.
- Backend functions live in `netlify/functions/`.

## Development

- Use Node.js and the committed npm lockfile. Install dependencies with `npm ci` when needed.
- Validate with `node --test tests/*.test.mjs`, `node netlify/build-alden.mjs`, and `git diff --check`.
- Static preview: `python3 -m http.server 8876 --bind 0.0.0.0 --directory paladin-preview`. Static preview does not run Netlify functions; use `npm run dev` for backend integration when the environment is configured.
- Source is plain HTML/CSS/JavaScript. Prefer existing patterns and avoid introducing a framework or heavy dependencies for small changes.
- Add new top-level static assets to the build copy list. The `rpg-icons/` directory is copied recursively.
- Check desktop and a roughly 390px mobile viewport after layout changes, including horizontal overflow.

## Design

- Keep the cinematic dark fantasy atmosphere: matte graphite surfaces, restrained violet highlights, readable type and colorful transparent artwork icons.
- `cinematic-theme.css` loads last and contains the current theme overrides.
- Major panels use the approved raster blackened iron border `rpg-icons/forged-frame.png`. Do not replace it with CSS-drawn ornaments without a user request.
- Preserve the animated collectible portrait card and its existing video. Avoid placing text over the face.
- Preserve lightweight animations, mobile map fullscreen mode, hash navigation, and named map markers.
- Main sections: sheet, spells/combat, inventory, notes, Faerun, Barovia and Vallaki maps. Vallaki artwork is intentionally rotated 180 degrees.

## Persistent Data

- Never reset, seed, overwrite or delete production notes, inventory, rerolls, combat state or map markers while changing the UI.
- Keep existing localStorage keys and Netlify Blobs store/key names stable. Inspect the corresponding implementation before changing storage.
- Notes have multiple pages. Preserve the legacy first-page data and `alden_notes_draft`; additional pages use separate persistence. A failed cloud read must not become an empty overwrite.
- Barovia/Vallaki user markers and notes must retain their cloud synchronization.
- Secrets such as `PORTRAIT_UPLOAD_TOKEN` belong in the hosting environment, not source files, commits, chat prompts or browser code. Production secrets are not needed for a static preview or unit tests.
- Do not copy real production user data into a development environment for testing.

## Git and Deployment

- Respect existing user changes and stage only task-related files.
- Use a feature branch for preparation or experiments. Do not push to `main` unless the user requests production publication.
- A push to `main` triggers Netlify production deployment. After an authorized production push, wait and verify the actual production page/assets before reporting success.
- The current cloud handoff branch includes the approved cinematic/iron-frame redesign, which has not yet been published to production.
