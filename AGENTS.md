# flip.js

Browser library for flat page-turn animations. It exposes a single active book through `window.flip`.

- `src/js/flip.js` owns the page stack, rendering layers, and transitions.
- `src/js/flip.basic.js` turns a book element with one page container into a swipeable book.
- `src/js/flip.page.js` wraps page content and creates its animation copy. `flip.draggable.js` handles input.
- `src/css/flip.css` lays out the layers. The README shows the DOM structure and API.

Run `bun run build` after source changes and include the regenerated, tracked `dist/` files. `bun run test` currently runs the build.

Run `bun run dev` and open the printed URL. The examples load the built files. Use Apollo for basic drag and swipe, Programmatic Book for minified-bundle and button navigation, and Edge Case Playground for mixed content, forms, and dynamic pages.

Local Conductor repository settings use `bun run build` for setup and `PORT="$CONDUCTOR_PORT" bun run dev` for the default Examples action.

## Pull request descriptions

- **Problem.** Describe the user-visible behavior, how to reproduce it, and what caused it. For a new feature, explain the workflow it enables.
- **Solution.** Explain what changed and how it addresses the problem. Include a short reproduction or before-and-after code sample when it makes the fix easier to understand.
- **Verification.** List the commands and scenarios you ran, their results, and any relevant limits on coverage.

Group related changes into focused PRs. For stacked PRs, link to the parent and make the review order clear. Keep unrelated follow-up bugs in the local `TODO.md`.
