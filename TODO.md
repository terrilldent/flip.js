# TODO

## Reduce the size of the readable source

### Before optimization

Measured at `46d0dfd` with `wc -lc src/js/*.js src/css/*.css dist/js/*.js dist/css/*.css`.
Sizes are uncompressed bytes. Repeat after rebuilding to compare changes.

| File | Lines | Bytes |
| --- | ---: | ---: |
| `src/js/flip.js` | 705 | 22,603 |
| `src/js/flip.basic.js` | 50 | 1,454 |
| `src/js/flip.draggable.js` | 237 | 8,319 |
| `src/js/flip.page.js` | 89 | 2,422 |
| `src/css/flip.css` | 121 | 2,952 |
| **Source total** | **1,202** | **37,750** |
| `dist/js/flip-v1.1.0.js` | 1,070 | 34,447 |
| `dist/js/flip-v1.1.0.min.js` | 5 | 18,445 |
| `dist/css/flip-v1.1.0.css` | 126 | 3,088 |

Keep the documented API and page
turn behavior intact. Start with the first two tasks and tackle Pointer
Events separately because it changes gesture handling.

### 1. [ ] Remove dead code and the invisible shadow layer

- In `src/js/flip.js`, the only active opacity assignment for `.flip-shadow`
  sets it to zero. Remove the element from `flip.init`, its display updates,
  the commented-out `getShadowOpacity` code and the obsolete shadow TODO.
- Remove the matching rules in `src/css/flip.css` and update the README's
  DOM diagram and layer description. Keep the visible panel box shadows.
  Also remove the duplicate wrapper selector and empty page rule.
- Reuse the index in `flip.removeListener` and drop the redundant parent
  check in `src/js/flip.page.js` while preserving the clone's insertion order.
- Compare both turn directions mid-drag and after release. Check that
  refreshing a page during a turn still updates its copy after the turn.

### 2. [ ] Retire legacy browser compatibility code

- Confirm and document the minimum supported browsers before dropping
  fallbacks. In `src/js/flip.js`, replace `nextFrame` and `cancelFrame` with
  native animation frame calls. Replace the five string aliases at the
  top of the file with direct style properties, `transitionend` and px units.
- In `src/css/flip.css`, remove redundant vendor prefixes. Check the
  WebKit-only transition separately since it has no unprefixed equivalent
  in that rule. Verify whether inline transitions already cover it.
- Check transform origins, quick releases with a pending frame, and
  programmatic turns in supported browsers, including Safari.

### 3. [ ] Share page-turn logic across directions

- In `src/js/flip.js`, extract the two-stage animation shared by `animatePop`
  and `flip.push`. Keep initial page setup, staging and stack changes separate.
  Preserve the deferred start, computed-style flush, rotation direction,
  completion timing and lock against overlapping turns.
- Extract a rotation helper for the repeated 3000px perspective transform
  and a helper for the four panel setup blocks in `dragListener.breach`.
  Allow missing panels at the ends of the book.
- In `getAngle`, normalize drag direction and distance once. Preserve the
  zero-distance case, 90-degree release threshold and 60-degree edge limit.
- Test both directions, reversing a drag, snapping back, dragging beyond
  either end, and closing from several pages deep. Check stack height and
  that each expected callback fires once.

### 4. [ ] Replace custom DOM utilities with native APIs

- Audit callers of `flip.remove`, `hasClass`, `addClass`, `removeClass`,
  `forEach` and `createElem` across the library and examples. These helpers
  are exposed on `window.flip` even though the README omits them. Decide
  whether external callers need compatibility wrappers before deleting them.
- Use `Element.remove()`, `classList` and array iteration internally. Keep
  the listener snapshot in `flip.fire` because listeners can remove themselves
  during dispatch. All internal element creation currently needs only a
  div with a class name.
- Verify page staging, class changes and multiple queued page refreshes.

### 5. [ ] Consolidate mouse and touch handling with Pointer Events

- In `src/js/flip.draggable.js`, replace parallel event paths and synthetic
  mouse suppression with pointer events, active pointer ID tracking and
  pointer capture. Review `flip.simulateTouch` in `src/js/flip.js` for
  compatibility. Scope any `touch-action` changes in `src/css/flip.css` to
  the book and preserve native scrolling and zoom.
- Preserve the 10px threshold, vertical gesture handling, interactive
  control exclusions and cancellation on a second touch. Handle
  `pointercancel` and lost capture without settling the same drag twice.
- Test mouse, touch and hybrid devices. Cover releasing outside the book,
  vertical scrolling, multitouch, links, form controls and editable text.

### 6. [ ] Simplify JavaScript declarations and callbacks

- In `src/js/flip.js`, replace forward-declared function variables and
  later assignments with named declarations. Use locally scoped `const`
  and `let` where supported by the browser baseline from task 2.
- In `flip.page.js` and `flip.draggable.js`, remove unnecessary `that = this`
  aliases. Simplify optional listener calls where supported, retaining
  their receiver and the order of `onShowComplete` followed by `onStay`.
- Simplify page creation in `flip.basic.js`. Appending content to its new
  wrapper already moves it out of the old container. Verify that all
  pages are processed in order, including a single-page book.

## Verification for each source change

Run `bun run build` and include regenerated tracked `dist/` files.
`bun run test` currently only builds. Run `bun run dev` and open the
printed URL to check the built examples.

- **Apollo** — drag and swipe forward and backward.
- **Programmatic Book** — check button navigation with the minified bundle.
- **Edge Case Playground** — check mixed content, forms and dynamic pages.
