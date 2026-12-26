# Changelog

Each version lists what was added, changed or removed. The version number also shows in the app under Settings.
The web build is currently ahead of the Android APKs (phone and Boox stay on 1.0.0 until they are rebuilt; the new sync timings apply to them after a rebuild).

## 1.5.10

- Checklists: the boxes sit level with their text on the web and phone. They were placed a fixed distance from the top, about 2 px too low; they are now centred on the line. The Boox was already level.

## 1.5.9

- Code blocks: line numbers no longer pile up at the top. Saving a note was wiping their positions; the 1.4.7 fix only covered blocks measured too early.
- Code blocks: start one by typing ``` and a language, then Enter (``` matlab, ```python, ```c++). Colours follow the language: MATLAB, Python, JavaScript, TypeScript, C, C++, C#, Java, Kotlin, Swift, Go, Rust, PHP, Ruby, Bash, PowerShell, SQL, R, Lua, HTML/XML, CSS, JSON, YAML, TOML and LaTeX. No language means MATLAB, as before; an unknown one is plain.
- Code colours: a comment no longer colours the lines typed after it.
- Code blocks have spell check off from the moment they are created or opened.
- Firefox: shortcuts (```, tables, checklists) work when the cursor was placed just outside a paragraph.

## 1.5.8

- Pin notes: "Pin to top" in each page's ⋮ menu (web and phone), the note's ⋮ menu (web), More (phone) and More (Boox). Pinned notes sit under "Pinned" at the top of their notebook; on the Boox they're marked "Pinned". The pin is saved in the note file, so it syncs. Unpin puts the note back.
- Web pages list: the notebook name shows in full again. New is now a compact + button, and Open HTML file moved to the settings menu (bottom left).

## 1.5.7

- HTML pages are only the page: no title, date, "HTML page" bar or toolbar, and the page fills the whole note area edge to edge (pages that fill the window and scroll inside themselves now show at full size instead of a thin strip)
  - Edit HTML code moved to the note menu (web ⋮, Boox More); on the phone the pencil still opens it
  - The page's <title> names the page whenever you save the code
  - Phone: HTML pages open with the notebook side bar hidden
- Links: coloured and underlined everywhere, and they open: tap while reading (phone and Boox open the phone's browser), click on the web (Alt+click puts the cursor in it instead)
  - Plain web addresses typed or pasted into a note show as links; the markdown keeps them exactly as written
  - Long links wrap instead of running off the screen
- Phone: the top bar is solid, so text no longer shows behind it while scrolling
- Phone: a long notebook name shortens instead of running under the buttons; Open HTML file moved to the ⋮ More menu

## 1.5.6

- HTML pages: "Open HTML file" (web: the page icon next to New; Boox: Open HTML) adds a .html file to the notebook as its own page
  - Shown seamlessly in the note area: no frame or border, full height, scrolls with the app, keeps its own styles and scripts
  - Sealed off: the page runs in a sandbox with no access to the app, your notes, storage or your GitHub token; links open outside the app
  - Edit code (or Edit on the phone) opens the HTML in a code view; Save or Ctrl+S keeps it, Esc or Back cancels
  - Synced to GitHub as <Notebook>/<Title>.html, with the page's details in a comment at the top so the file still opens in a browser; a plain .html file added to the repository by hand becomes a page too
  - Search finds the page's text; export and print use the page itself
- Phone: tapping the text now hides the notebook side bar for a full-width note (1.5.5 hid the top bar and Android's bars instead); tap again, Back or the pages list brings it back

## 1.5.5 (Dec 22, 2026)
- Phone: tap the text while reading to go full screen. The top bar slides away and Android's status and navigation bars hide (swipe from the edge to peek at them). Tap again, press Back, press Edit or open another page to leave full screen.
- Phone: haptics, using Android's own feedback patterns (they follow the phone's touch-feedback setting):
  - ticking a checkbox: a firm confirm; unticking: a light tick
  - formatting buttons and Sync: a light tap; sync finished: confirm; sync failed: a reject buzz
  - starting to edit: a click; leaving edit, undo, redo, full screen on and off: a light tick
  - opening the full-screen viewer: a click; double-tap zoom: a tick
  - posting a comment: confirm; removing an image: a heavy press
- New Android bridge in the app itself (no extra libraries) for haptics and full screen.

## 1.5.4 (Dec 22, 2026)
- SVG images match the theme: an SVG drawn for a dark page is shown with light colours on a light page (and the other way round). Hues are kept; saturated colours are adjusted to stay readable. Your saved SVG code is never changed.
- The Boox and exports (PDF and HTML) always use the light version.
- The white backing behind SVGs is gone; it is no longer needed.
- Mermaid diagrams already followed the theme and used light colours in exports; unchanged.

## 1.5.3 (Dec 22, 2026)
- SVG images that draw their own background (for example a dark card with rounded corners) no longer get white corners. The white backing is only added to SVGs without a background, so black lines stay visible on the dark theme.

## 1.5.2 (Dec 21, 2026)
- Phone: tapping a note no longer starts editing. Press the new pencil button at the top to edit; editing starts where you are reading. Checkboxes can still be ticked while reading.
- Phone and Boox: the floating list bar is gone. While in a list or checklist, Indent and Outdent appear in the bottom bar (in place of superscript and subscript). The web keeps its list controls in the top toolbar.

## 1.5.1 (Dec 21, 2026)
- Full-screen viewer for images, diagrams and SVG images: fits the screen, zoom with the buttons, mouse wheel, pinch or double-tap, drag to move around. Esc or the Android back button closes it.
- Every image and diagram has a small full-screen button in its corner. Images also get "Full screen" in their tools. On the phone and Boox, tapping an image or diagram while reading opens it full screen.
- SVG images from code: paste SVG code into a note (or type ```svg) and it shows as a picture. Saved as an ```svg code block. Scripts and links to outside files in the SVG are blocked.
- Diagrams now hug their content, so the full-screen button sits on the picture's corner.

## 1.5.0 (2026-12-21)

- The list tools (indent, outdent, move, numbering style) no longer float over your text. On the web they are part of the top toolbar; on the phone and Boox they sit just above the bottom toolbar.
- New Checklist button on web, phone and Boox. It turns a paragraph, heading or whole list into a checklist, and a checklist item back into a paragraph.
- Diagrams sit flush with the text, with no box around them.
- Open full size is now a small icon in the diagram's corner (shown on hover on the web), and no longer appears inside the diagram editor.

## 1.4.9 (2026-12-19)

- Text typed straight into a new note is the normal size from the first letter (it was small until you pressed Enter).
- Copying from a note puts one line break between paragraphs instead of a blank line, keeps real blank lines, and leaves out the Copy button and code line numbers.

## 1.4.8 (2026-12-17)

- Spell check is on in note text and titles on web, phone and Boox. It was switched off before. Code blocks, inline code and maths are not spell checked.

## 1.4.7 (2026-12-17)

- Code block line numbers: in Firefox they could all pile up at the top of the block, because they were measured before the block was laid out. They are now measured again when a block appears or changes size and when fonts finish loading. Checked in Firefox.

## 1.4.6 (2026-12-17)

- PDF export: the browser no longer prints its own header and footer (note title, about:srcdoc, page number, date). The page margins are now part of the document and repeat on every page.
- Code blocks show small line numbers on the left. A wrapped long line keeps one number. The numbers are not part of the text, so they are never copied, saved or exported.

## 1.4.5 (2026-12-17)

- Blank lines you add between paragraphs now sync. They were dropped when the note was written to its markdown file, so other devices showed the paragraphs run together. They are now written as &nbsp; (Obsidian shows that as an empty line too). Blank lines at the very start or end of a note are still left out.

## 1.4.4 (2026-12-17)

- Sync dot on the phone and web now has four states: solid (synced), ring (changes not uploaded yet), pulsing (syncing), red (failed or not set up). The web label says "Not uploaded yet" when changes are waiting.

## 1.4.3 (2026-12-17)

- Sync: a screen that fell behind a sync can no longer save its old content over newer text. The screen remembers which version it shows; saving only stores what was actually changed on that screen, merged into the newer version.
- Sync: when one device deletes text that another device changed, the text is kept, whichever edit is newer.
- Sync: before a note with text is uploaded empty, or emptied by another device, its text is saved to Recover notes.

## 1.4.2-web (2026-12-17)  Sync screen and cleanup fixes

### Fixed
- The 1.4.1 cleanup could empty a note: when every copy in a note was marked as a conflict, it removed all of them. Now it never removes text. A marked copy that repeats text already in the note is removed, and any other marked copy just loses its mark and stays. (The note as it was before the 1.4.1 cleanup is in Settings → Recover notes.)
- Web and phone: after a sync changed the open note, the screen could keep showing the old text while saying "Synced just now". This happened when the cursor was in the note, or when a sync only tidied the note. The screen now updates as soon as the sync finishes and keeps the cursor where it was. If you were typing while the sync ran, both your typing and the other device's change are kept, and the screen catches up within a few seconds of you pausing.
- Deciding whether you typed since a sync now compares the screen with itself, not with a differently formatted copy, so a screen you didn't touch can't win over a newer version from another device.

## 1.4.1-web (2026-12-16)  Old conflict copies

### Fixed
- Notes showing "Conflicting edit from other device" copies. Only app versions before 1.2 write these, so a device still on an old version was syncing. Every newer device now removes the copies on its next sync, saves the note as it was (copies included) in Recover first, and uploads the clean note.

### Added
- Each sync on GitHub now names the app version in its message ("Sync from Phone (app 1.4.1-web)"), so a device on an old version is easy to spot in the repository history.

## 1.4.0-web (2026-12-06)  Undo/redo and code colours

### Added
- The app keeps its own undo history per note. Ctrl+Z undoes; Ctrl+Y and Ctrl+Shift+Z redo, also from the browser's Edit menu. Quick typing is grouped into one step. Opening another note, or a sync changing the open note, starts a fresh history, so undo never brings back an older synced version.
- Phone: undo and redo arrows in the top bar while editing.

### Fixed
- Ctrl+Z skipped or lost changes: the app tidies the page as you type (markdown shortcuts, code blocks, images), and each of those wiped the browser's own undo list.
- Code colours (keywords, strings, comments) now attach to the code text itself, so they show in Firefox and other browsers too.

## 1.3.5-web (2026-12-04)  Boox

### Changed
- Boox: no more 'Syncing…' and 'Synced' popups at the bottom. The top bar already shows 'Synced 6:54 PM'. A popup now appears only when a sync you started fails, with the reason.

## 1.3.4-web (2026-12-04)  Boox code size

### Changed
- Boox: code blocks are the same size as the text (16 px, was 13), in IBM Plex Mono at a heavier weight, with darker comments and a bigger language label. Long lines wrap instead of being cut off.

## 1.3.3-web (2026-12-04)  web, phone, Boox. Fixes changes being undone

### Fixed
- **A pulled change was written back over the other device (the Boox undoing deletions made on the web).** When a sync replaced the note you had open, the screen still held the old text. Before redrawing, the Boox saved that old screen text into the note as if you had typed it, then uploaded it. Now the screen is dropped and redrawn from the pulled version. If you are typing in the note while a sync arrives, only what you typed is merged into the newer version.
- Before every sync, what is on screen is saved first, so nothing you just typed is missed by the merge.
- Tests now cover both cases on web, phone and Boox layouts.

## 1.3.2-web (2026-12-04)  web only. Sync diagnostics

### Changed
- Sync no longer trusts the browser's online/offline flag (e-ink Wi-Fi and Android WebViews report it wrongly and stayed stuck on 'Offline'). It just tries, and the request decides.
- Sync errors are explained in plain words: rejected token, missing permission, repository not found, cannot reach GitHub.
- Boox: the sync button now says 'Sync problem' (not 'Offline') and tapping it shows the reason.

## 1.3.1-web (2026-12-04)  web only

### Fixed
- Math fractions and scripts rendered with the top and bottom pulled far apart. The editor's cleanup removed plain spans from the note, and KaTeX builds fractions out of such spans. Math, diagrams and tool buttons are now left alone. A test now guards this.

## 1.3.0-web (2026-12-04)  web only. Export

### Added
- Export. Open it from the settings (gear) menu, Export…, or from the note's menu, Export this note….
  - This page: Markdown file, copy to clipboard, PDF in US Letter or A4, each as auto-fit (scaled so nothing is cut off) or plain (as it is), and a single HTML file. PDFs open the print dialog at the right paper size: choose Save as PDF.
  - Many pages: a folder of markdown files or a folder of HTML files, for this notebook or all notebooks. Chrome and Edge write straight into a folder you choose; other browsers download a zip. Trash is never exported.
  - Comments are in the same file: markdown footnotes, or numbered notes with the commented words highlighted in HTML and PDF. Math and diagrams are included in HTML and PDF.
- Small version tag at the bottom left of the desktop layout.

### Changed / Removed
- Nothing.

## 1.2.0-web (2026-12-04)  web only. Sync safety release

### Fixed (sync)
- **Notes vanishing after a sync.** GitHub's answer about the latest version could come from the browser's cache and be up to a minute old. A note you had just synced then looked 'deleted on another device' and was removed here. Every GitHub request now bypasses the cache, and the app refuses any answer older than the version it last synced.
- A sync never deletes a file in the repository that this device did not load itself. A file that fails to read is left alone.
- If a sync would remove many notes at once (more than 3 and more than half), it keeps them and re-uploads instead.
- No more conflict markers in notes. Different words in the same paragraph now merge automatically. If the same words were changed on two devices, the newer edit is kept and the other version is saved under Settings, Recover notes (kept 60 days).
- Failed syncs retry quietly with a growing delay. 'Sync failed' only shows after 3 misses in a row, or right away when you press sync yourself.
- Only one browser tab syncs at a time.
- Uploads now wait until you stop typing: web 8 s, phone 20 s, Boox 45 s. Other devices are checked every 30 s on the web, 3 min on the phone, 10 min on the Boox, never while you are typing. Closing or leaving the app uploads right away.

### Added
- Settings, Recover notes: lists saved copies (anything sync removed or did not keep) with a Restore button that makes a new note.
- Images: smaller and larger buttons (10% steps, saved in the markdown), a Caption button, tools on hover, and a clearer caption box. Large images can no longer exceed the window.

### Changed
- Notebook tabs in the rail line up with the selected tab (the unselected ones were 5 px off).

### Removed
- Nothing.

## 1.1.0-web (2026-12-02)  web only

### Added
- IBM Plex Sans (text) and IBM Plex Mono (code) are bundled with the site, so they load offline and no request goes to a font service.
- Sync status text beside the dot in the web header: "Synced 2 min ago", "Syncing…", "Sync failed", "Not connected". Updates every 15 seconds. Hidden on very narrow windows.
- The notebook name in the header is now a button that jumps to that notebook's page list.
- Version number in Settings, and this changelog.

### Changed
- Images are always their own block. Inserting one splits the current line at the caret, puts the image in the middle and an empty line after it with the caret there. Any text or element found inside or beside an image is moved to its own line.
- Relative times now continue past an hour ("3 h ago", "2 d ago") instead of "180 min ago".

### Removed
- Nothing.

## 1.0.0 (2026-12-01)  web, phone, Boox
- First full release: markdown notes synced to a private GitHub repo, comments, tables, LaTeX and Mermaid, images, lists, archive and trash, drag organising, engineering symbols, MATLAB-coloured code, subscript and superscript.
