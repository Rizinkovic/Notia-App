# Notia

**Notia is a lightweight, offline-first workspace for notes, documents, tasks and personal planning.** It brings everyday writing, organization, reading and productivity tools into one application, with a desktop version for Windows and a mobile version available separately.

Notia is designed to keep your work accessible on your device without depending on an online account for its core features. Optional integrations, such as the Gemini reading assistant, connect to external services only when you choose to use them.

**Created by [Song Richard](https://srichard.site).**

<p align="center">
  <a href="https://notia.srichard.site">Official website</a> ·
  <a href="https://github.com/Rizinkovic/Notia-App/releases/latest">Windows download</a> ·
  <a href="https://notia.srichard.site">Mobile download</a>
</p>

---

## Downloads

| Platform | Download |
| --- | --- |
| **Windows desktop** | [Download the latest Notia installer](https://github.com/Rizinkovic/Notia-App/releases/latest) |
| **Mobile** | [Visit notia.srichard.site](https://notia.srichard.site) and download the mobile version |

The Windows desktop application supports Windows 10 and Windows 11. The mobile application is distributed separately from the desktop installer; use the official website for its download.

## What Notia does

### 1. Notes and writing

Notia provides a flexible editor for creating and organizing everyday notes, study material and longer documents.

- Create, edit, search and organize notes into categories.
- Rich-text formatting: headings, paragraphs, lists, checklists, quotes, links, alignment, colors and tables.
- Insert images, resize and align them inside notes.
- Write and format code with syntax colorizing.
- Create diagrams and charts, including importing spreadsheet data from CSV and XLSX files.
- Write mathematical expressions with offline LaTeX rendering powered by KaTeX.
- Find text inside notes.
- Spell-checking with language auto-detection.
- Multiple fonts, tooltips, resizable notes list and a more adaptable editing workspace.
- Export notes to DOCX, PDF, Markdown and TXT.

### 2. Tasks, reminders and planning

- Create tasks with due dates and completion status.
- Switch between list and monthly calendar views.
- Receive reminders for upcoming tasks.
- Keep reminders running while the main window is hidden, with optional startup behavior.

### 3. Document library and reading

Notia includes a personal library for reading supported documents and ebooks.

**Supported formats:** PDF, EPUB, DOCX and MOBI.

- Import documents into a cover-flow or list-based library.
- Open supported files directly from Windows Explorer using the **Open in Notia** context-menu integration.
- Navigate documents using their table of contents where available.
- Track reading progress, current position and reading time.
- Search within a document.
- Add bookmarks and highlights, and manage saved extracts.
- Use full-screen reading, zoom controls and night mode.
- Copy selected passages and highlights into notes.
- Open PDF, EPUB, DOCX and MOBI files from the library.

**DOCX support:** Notia reads paragraphs, headings, basic inline formatting and tables. It is not a full Microsoft Word layout engine: embedded images, footnotes, tracked changes, complex numbering and exact page-layout fidelity are not currently supported.

### 4. Gemini document assistant

Notia includes an optional AI assistant for asking questions about the document currently being read.

- Ask questions about a book or document using its extracted text.
- Request a summary of the whole book or a particular chapter or section directly in the chat.
- Receive answers grounded in document excerpts, with page or section references where available.
- Ask follow-up questions in a conversational interface.
- Browse previous conversations and start new chats. Chat history is stored locally on the device and organized by document.
- View formatted AI responses, including bold and italic text, headings, lists, quotations and code blocks.
- Save generated summaries into Notia Notes and export them to PDF.

**Model:** Gemini 4 Hydrogen, using Google's Interactions API. Gemini 4 Hydrogen is available on Google's free tier, subject to rate limits and model availability.

**API key and privacy**

- Gemini is optional and requires your own Google AI Studio API key.
- On Windows, the key is stored in Windows Credential Manager through the operating-system credential store, rather than in Notia's local notes database.
- Older plaintext API keys from previous builds are migrated to the credential store when Gemini is next used, then removed from the local database.
- When you use Gemini, the relevant document text and your prompts are sent to Google's API for processing.
- Review [Google's terms](https://ai.google.dev/gemini-api/terms) and [Gemini API additional terms](https://ai.google.dev/gemini-api/docs/terms) before sending sensitive information. Free-tier usage is subject to Google's quotas and data-use policies.
- Scanned PDFs without an extractable text layer are not readable by this text-based assistant; OCR is not currently included.

### 5. Security and privacy

- Optional PIN or password app lock.
- AES-256-GCM encryption at rest for protected app data.
- Locked categories for additional privacy.
- A built-in password vault.
- Encrypted `.ntia` backup files.
- Privacy shield to help prevent screen capture.
- A restrictive Content Security Policy and no remotely hosted application scripts.
- Local-first storage for core notes, tasks and library data.

### 6. Sharing and export

Notia offers several ways to share your work:

- Temporary Wi-Fi sharing through a local, token-protected file server.
- Bluetooth sharing through the Windows Bluetooth file-transfer workflow.
- Share through email and supported social or messaging apps.
- Save files for upload to cloud storage services such as Google Drive.
- Export notes and documents to supported file formats.

Sharing is initiated by the user. Notia does not continuously upload your notes to a cloud account.

### 7. Interface and usability

- English and French interface.
- Light and dark themes.
- Settings and keyboard-shortcut reference.
- Built-in onboarding/tutorial.
- Update notifications.
- Windows installer with English and French language selection.

### 8. AI chat, lock-screen and reliability improvements

Recent improvements to the desktop application include:

- Removed the vague one-click Summary action; users can ask the assistant for a whole-document or chapter summary in their own words.
- Added persistent, locally stored Gemini chat history, with controls to revisit previous conversations or start a new chat.
- Improved AI response presentation so common Markdown formatting is displayed as formatted text instead of raw markers.
- Added a password visibility control to the app-lock screen and improved the visibility and usability of its input field.
- Added reporting for unexpected JavaScript errors and unhandled asynchronous failures, with a dismissible recovery notice and a reload action.
- Added an attempt to save the current application state when an unexpected runtime error is reported.

The recovery notice helps make failures visible and gives the user a way to reload the application. It does not guarantee that every underlying crash or application defect is fixed.

---

## Getting started

### Windows desktop

1. Open the [Notia releases page](https://github.com/Rizinkovic/Notia-App/releases/latest).
2. Download the latest Windows installer.
3. Run the installer and follow the setup instructions.
4. Launch Notia and start creating notes, tasks or adding documents to your library.

If Windows displays its SmartScreen warning, review the publisher information before choosing whether to continue.

### Mobile

Visit **[notia.srichard.site](https://notia.srichard.site)** and use the mobile download provided there. The mobile application is a separate download from the Windows desktop installer.

### Set up Gemini

1. Open the document you want to discuss in Notia.
2. Open the Gemini assistant from the reader toolbar.
3. Create an API key in [Google AI Studio](https://aistudio.google.com/app/apikey).
4. Enter the key in Notia when prompted.
5. Ask questions or request a summary of the document or a specific chapter.

Gemini is optional. Notes, tasks and the document library do not require a Gemini API key.

---

## Build from source

The desktop application is built with Tauri 2, Rust and a lightweight web frontend.

### Requirements

- Windows 10 or Windows 11
- Node.js 20 or later
- npm
- Rust toolchain
- Microsoft C++ Build Tools
- WebView2 Runtime

### Build

```bash
git clone https://github.com/Rizinkovic/Notia-App.git
cd Notia-App
npm install
npm run vendor
npm run icons
npm run build
```

The Windows NSIS installer is generated under:

```
src-tauri/target/release/bundle/nsis/
```

For implementation details and the application workflow, see [the system design and workflow documentation](docs/system-design-and-workflow.md).

## Technology

- **Desktop framework:** Tauri 2
- **Backend:** Rust
- **Frontend:** HTML, CSS and vanilla JavaScript
- **Document rendering:** PDF.js and built-in EPUB, MOBI and DOCX readers
- **Mathematics:** KaTeX
- **AI assistant:** Gemini 3.5 Flash Lite via the Google Gemini Interactions API
- **Credential storage on Windows:** Windows Credential Manager through the Rust keyring integration

## Known limitations

- The desktop application is currently distributed for Windows 10 and Windows 11.
- DOCX reading supports common document structures, not every feature or layout supported by Microsoft Word.
- OCR for scanned PDFs is not included.
- Gemini requires an internet connection and a user-provided API key. Its availability depends on Google's service, model access and usage quotas.
- Gemini answers can still be incomplete or incorrect; verify important information against the original document.
- Gemini sends the relevant document text and prompts to Google when used.
- The runtime recovery notice improves error reporting and recovery, but it is not a substitute for fixing every possible underlying application error.

## Contributing and reporting issues

Bug reports, feature requests and contributions are welcome.

- [Report a bug or request a feature](https://github.com/Rizinkovic/Notia-App/issues)
- [View the source code](https://github.com/Rizinkovic/Notia-App)
- [Download the latest release](https://github.com/Rizinkovic/Notia-App/releases/latest)

When reporting a problem, include your Windows version, Notia version, the steps needed to reproduce it and any error message shown by the application. Do not include API keys or private document contents.

## License

Notia is released under the [MIT License](LICENSE.txt).

---

<p align="center">
  Made by <a href="https://srichard.site">Song Richard</a>
</p>
