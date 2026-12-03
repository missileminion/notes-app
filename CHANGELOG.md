# Changelog

Each version lists what was added, changed or removed. The version number also shows in the app under Settings.
The web build is currently ahead of the Android APKs (phone and Boox stay on 1.0.0 until they are rebuilt).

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
