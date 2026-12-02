# Notia
Offline note-taking, tasks and planner for Windows 10/11. Made by [Song Richard](https://srichard.site). MIT.
Features: notes, categories, rich editor, code colorizing, tasks + month planner, reminders, PDF/DOCX library with reading progress and document-grounded Gemini assistant, sharing (Wi-Fi, Bluetooth, social, email, Drive), FR/EN, light/dark.
Build: run the *build-windows* workflow (or push a `v*` tag), download `Notia-Setup`. Docs: `docs/system-design-and-workflow.md`.

## Download

[⬇️ Download Notia for Windows](https://github.com/Rizinkovic/Notia-App/releases/latest)

Works on Windows 10 and 11. Run the installer and follow the steps. If Windows shows "Windows protected your PC", click **More info**, then **Run anyway**.

## What's new in 1.3 (development branch)\n\nDOCX library reader and Windows right-click integration · Gemini 3.5 Flash Lite document-only Q&A and whole-book/chapter summaries · export summaries into a new note and optionally PDF · normalized reading progress counters.\n\nGemini requires a user-supplied Google AI Studio API key. Document text and prompts are sent to Google's Gemini API; the free tier is subject to quotas and Google data-use terms. API keys are stored in Windows Credential Manager, protected by the Windows user account; they are not stored in Notia's local database or backups. Scanned PDFs without a text layer are not readable by this text-only integration. DOCX rendering currently covers paragraphs, basic inline formatting, headings and tables; embedded images, tracked changes and complex Word layouts are not fully supported.\n\n## What's new in 1.2

Ebook/document "Open in Notia" (right-click, PDF/EPUB/DOCX/MOBI) · cover-flow / list library · full ebook/document reader (TOC, Ctrl+L full screen, ↓ to keep reading, highlights, bookmarks, search, DOCX reading) · find in note · spell-check language auto-detect · more fonts + tooltips · dynamic tables · resizable notes list · image resize/align · diagrams · charts (xlsx/CSV import) · offline LaTeX formulas (KaTeX) · DOCX/PDF export with images · PIN/password lock with AES-256-GCM encryption at rest · locked categories · passwords vault · encrypted `.ntia` backups · update notifier · settings with shortcut list · privacy shield (blocks screen capture).

Build: `npm install && npm run vendor && npm run build` (vendor now also copies KaTeX).
