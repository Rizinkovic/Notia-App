# Notia — system design & workflow

## 1. Goals and constraints
Offline Windows 10/11 note app, lightweight, professional, FR/EN, no external APIs, no readable source in the shipped product, standard installer, public source repo, mobile version later.

## 2. Architecture
```mermaid
flowchart LR
  UI["UI: HTML/CSS/JS (src/)"] -- invoke --> RS["Rust core (src-tauri/)"]
  RS --> FS[(Files: export, PDFs)]
  RS --> NET["LAN share server (std::net)"]
  RS --> OS["Tray, autostart, notifications, Bluetooth wizard"]
  UI --> LS[(WebView2 local storage: notes, tasks, library)]
```
- **Why Tauri 2:** system WebView2 (no bundled browser) gives a ~5–10 MB installer and low RAM, and the UI is embedded in the compiled `.exe`. Electron was rejected as heavy and its `asar` is trivially extractable.
- **Why vanilla JS:** no framework, no runtime dependency except the PDF engine (`pdfjs-dist`, copied to `src/vendor` at build time).
- **Installer:** NSIS, license page, English/French choice, per-user install (no admin rights).

## 3. Modules
| File | Role |
|---|---|
| `src/app.js` | state, categories, notes, editor, code colorizer, tasks, reminders, TXT/MD/DOCX export, themes, i18n |
| `src/extra.js` | PDF library and viewer, month planner, PDF writer, sharing, tutorial, extra editor tools, shortcuts |
| `src-tauri/src/main.rs` | save dialog, file read, LAN server, Bluetooth launcher, tray, autostart, close-to-tray |

## 4. Data model (one JSON document, per-user, offline)
`{lang, theme, tour, cats[{id,name}], notes[{id,cat,title,html,ts}], todos[{id,text,due,done}], geminiApiKey?, lib{secs, books[{id,path,name,page,max,total,secs}]}}`
Autosave on every change. Library source files are never copied: the library stores their path, last page, furthest page (`max`, used for percent read), and seconds read (counted only while the viewer is open and the window focused). 10 books max.

## 5. Key decisions
- **Reminders** run in a 15 s timer; closing the window hides it to the tray and the optional "Start with Windows" setting keeps reminders alive after reboot. Quit from the tray menu.
- **Sharing without APIs:** Wi-Fi = a temporary HTTP server on a random port with a random token, serving only the shared file; Bluetooth = Windows' built-in `fsquirt` wizard; Telegram/WhatsApp/email = share URLs and `mailto:`; Drive = save the file, open Drive in the browser.
- **PDF export** is a built-in text-only writer (Latin-1). For images or exact styling use Print, then "Microsoft Print to PDF".
- **Security:** strict CSP, no remote scripts, the share server stops when its dialog closes, and nothing leaves the PC unless the user shares it.

## 6. Document reading and Gemini\nDOCX files are opened from the Windows shell context menu or the library. The current DOCX reader extracts `word/document.xml` from the Office Open XML package and renders paragraphs, basic bold/italic/underline, heading styles and tables. Embedded media, tracked changes, footnotes, complex numbering and layout fidelity are not implemented.\n\nGemini is optional and uses the user's own API key with `gemini-3.5-flash-lite`. The client extracts text from the open document, labels page/section evidence, selects relevant chunks for questions, and uses staged summaries for long documents. The system instruction treats document excerpts as untrusted evidence and forbids outside knowledge; this reduces but cannot eliminate model hallucinations. Scanned PDFs without a text layer need OCR (not included). The API key is stored using Windows Credential Manager through the Windows-native keyring backend. It is not stored in Notia's local database or backups. Existing keys from older builds are migrated into Credential Manager the next time the Gemini integration is used, then removed from the local database. Text and prompts are transmitted to Google's API; users must review Google's terms and free-tier data-use policy before sending sensitive material.\n\n## 7. Build workflow
1. `npm install` 2. `npm run vendor` (PDF engine) 3. `npm run icons` (from `src/icon.svg`) 4. `npm run build` → `src-tauri/target/release/bundle/nsis/*.exe`.
CI does all four on `windows-latest` (`.github/workflows/build.yml`, run manually or push a `v*` tag).

## 8. Test checklist
Install on Windows 10 and 11; create/delete categories; paste code and images; export all formats and open them in Word/Reader; reminder with window hidden; Wi-Fi share from a phone; Bluetooth wizard; add PDFs, EPUBs, MOBI and DOCX; test DOCX headings/tables and Windows context menu; verify Gemini API-key setup, document-grounded Q&A, chapter/whole-book summaries and Notes/PDF export; close and reopen to check page/percent/time; FR/EN and dark/light.

## 9. Roadmap
Full-fidelity PDF export, QR code for Wi-Fi share, SQLite storage and sync format for the mobile app, note encryption, backup/restore, PDF text search.
