# Design

The uploader should look and behave like a native app in the latest macOS (Tahoe, Liquid Glass design language), rendered in a browser inside the Google Apps Script web app iframe. The goal is that a Mac user feels they are using a small system utility, not a web page.

This document defines intent and constraints. Exact values live in the CSS; update this file when a decision changes.

## Scope

One task: pick a single file and upload it to a Drive folder. The UI is one centered window-like surface with these states. State changes swap content in place with no resizing and no layout animation:

1. **Empty**: nothing selected; invites a drop or a click.
2. **Filled**: a file is selected; shows a file card (name, size, Remove) with the Upload button below it.
3. **Uploading**: progress is shown; actions are disabled.
4. **Result**: success, error, or validation warning (e.g. file over the size limit), shown in place of the form.

## Principles

- **Deference**: the content (the file) is the focus; chrome stays quiet.
- **Familiarity**: reuse macOS conventions (default button, focus ring) rather than inventing new patterns.
- **Clarity**: one primary action per state; no decorative elements that do not carry meaning.
- **Native feel over pixel mimicry**: match proportions, motion, and behavior; do not fake window traffic lights or a menu bar.

## Visual language

### Material

- Liquid Glass surfaces: translucent layers with `backdrop-filter` blur and saturation, a subtle 1px inner highlight, and a soft diffuse shadow.
- Use glass only for layers that float above content (the main surface). The dropzone interior stays flat.
- The page background is a soft, low-contrast gradient (a stand-in for the desktop wallpaper) so the glass has something to blur; it adapts to light and dark.
- Provide a solid fallback when `backdrop-filter` is unsupported, and honor `prefers-reduced-transparency` by switching to opaque surfaces.

### Color

- Define every color as a CSS custom property on `:root`; no raw color values in rules.
- Follow macOS semantic roles: window background, control background, label / secondary label / tertiary label, separator, fill, accent.
- Accent is the system blue. Destructive and error use system red; success uses system green. Use accent only for the primary action, focus, and drag-over state.
- Support light and dark via `prefers-color-scheme`; both are first-class and tested.
- Text contrast meets WCAG AA in both schemes, including on translucent surfaces.

### Typography

- Font stack: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "Hiragino Sans", system-ui, sans-serif`. No web fonts.
- Sizes follow the macOS text styles: 13px body, 11px caption/secondary, 15px headline (result title), 20px for the surface title.
- Weights: regular for body, semibold for titles and primary button. Tabular numerals for file sizes.
- Japanese is the UI language; keep copy short and use the same polite, neutral tone as macOS system dialogs.

### Shape and spacing

- 4px spacing grid.
- Concentric corner radii: surface 20px, dropzone 14px, inner elements 8-10px, so nested corners stay visually parallel.
- Buttons are capsules (fully rounded) for both primary and secondary actions, matching Tahoe controls; the radius rule above applies to non-button elements.
- The surface has a fixed max width (about 420px), is centered, and shrinks to full width with 16px gutters on small screens. No horizontal scroll.

### Iconography

- SF Symbols-style line icons drawn as inline SVG: 1.5px stroke, round caps, `currentColor`. No icon fonts or external images.
- Icons never appear alone for critical actions; they accompany a text label or have an `aria-label`.

## Components

### Window surface

A single glass panel containing a title ("ファイルをアップロード") and a fixed-height body that holds either the dropzone or the file card plus the Upload button. No fake title bar.

### Dropzone

- The body has one fixed height (232px). In Empty the dropzone fills all of it; in Filled the file card and the Upload button split it. The two states are plain show/hide swaps of separate elements, so the total height is identical and nothing is animated.
- Empty: a real `<button type="button">` (not a div with `role="button"`) so keyboard and assistive technology behavior is native, and it does not submit the form. It has a dashed separator-colored outline, a document icon, and one line of text. Hover shows a subtle fill; drag-over switches to an accent outline and tinted fill.
- Filled: a non-interactive file card (tinted fill, no dashed outline) with an accent file icon, the file name as the title (middle-ellipsis, centered), the size as the secondary line, and a Remove button (a button must not be nested inside another button). Dropping on a filled zone is ignored.
- Only one file at a time; the size limit is 50 MB, checked client-side before reading and again on the server.

### Buttons

- **Primary** (Upload): accent fill, white label, semibold, full width directly below the file card; it exists only while a file is selected and is disabled during upload. It is the form's submit button, so Return triggers it unless another button has focus.
- **Secondary** (Remove, result dismiss): translucent fill, label color.
- States: hover (slight brighten), pressed (slight darken, no scale jump), disabled (reduced opacity), focus-visible (2-3px accent focus ring outside the control).

### Progress

- A thin bar with the macOS track/fill look, shown inside the file card in the same slot as the Remove button (which hides while uploading) so the card never resizes. Since `google.script.run` gives no progress events, it is indeterminate and labeled plainly ("アップロード中…"). Do not fake percentages.
- Respect `prefers-reduced-motion` by replacing the animation with a static state.

### Result view

- Result and validation messages replace the form inside the window body, at the same fixed height, so nothing overlaps or clips at any iframe size.
- Contents: status icon, bold title, one-line message, one button (OK). The button is the default button.
- Nothing auto-dismisses: the user may look away during an upload and must still find the outcome. OK or Escape returns to the form.
- Focus moves to OK on open. On close it goes to the Upload button if a file is still selected (e.g. after an error, so the user can retry), otherwise to the dropzone.

## Motion

- Short fades for state transitions, 200-350ms; hover and press feedback under 120ms.
- Prefer animating `transform` and `opacity`; color changes for hover and press states is the only other exception.
- With `prefers-reduced-motion`, replace movement with simple fades or no animation.

## Interaction

- Click, Return, or Space on the focused dropzone opens the file picker. While Empty, dragging a file anywhere over the surface highlights the dropzone, and dropping anywhere on the surface selects it.
- Remove clears the selection and returns to Empty with focus on the dropzone.
- While uploading, all controls are disabled and the surface is `aria-busy`.
- The pointer cursor appears only on clickable controls; text is not selectable on controls (`user-select: none`), matching native apps.

## Accessibility

- Semantic elements first (`button`, `form`, `label`); ARIA only where HTML cannot express it.
- The result view uses `role="alert"` so it is announced when it appears; other status changes go through a live region.
- All interactive targets are at least 28px tall (44px on touch); focus is always visible.
- Honor `prefers-color-scheme`, `prefers-reduced-motion`, `prefers-reduced-transparency`, and `prefers-contrast`.
- Set `lang="ja"` on the document.

## Technical constraints

- Self-contained HTML files (HtmlService serves one file per page): `src/index.html`, and `src/invalidLink.html`, a static message shown instead when the link key is unknown or expired; inline CSS and JS, no external requests or libraries.
- Runs inside the GAS iframe: avoid relying on parent-page features, set the viewport meta, and keep the layout correct at any iframe size.
- System fonts and SVG only, so there is no network dependency and no layout shift on load.
- Any new CSS feature must degrade gracefully in current Safari, Chrome, and Firefox; Safari on macOS is the reference browser.

## Out of scope

Multiple files, upload history, folder selection, authentication UI, and settings. Add them to this document before building them.
