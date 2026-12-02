# Notia

**A lightweight, offline-first workspace for notes, documents, tasks and planning on Windows.**

Notia keeps everyday work in one desktop app: write and organise notes, manage tasks, read documents, and plan your month. It is built with Tauri and a native Rust core, with a small HTML, CSS and JavaScript interface.

[Website](https://notia.srichard.site) · [Latest release](https://github.com/Rizinkovic/Notia-App/releases/latest) · [Report a bug](https://github.com/Rizinkovic/Notia-App/issues)

---

## Features

### Notes and writing
- Create, edit and organise notes with categories.
- Rich-text editing, tables, images, code blocks and mathematical formulas.
- Export notes to common document formats, including PDF and DOCX.
- Find text within notes and work with multiple editor tools.

### Tasks and planning
- Create tasks with due dates and completion status.
- Use the monthly planner to keep track of your schedule.
- Set reminders and optionally start Notia with Windows.

### Document library and reader
- Open and read PDF and supported ebook/document formats from the library.
- Read DOCX files, including headings, paragraphs, basic text formatting and tables.
- Track reading progress and time spent reading.
- On Windows, use the file Explorer context menu to open supported documents in Notia.

DOCX rendering is not a full Microsoft Word replacement: embedded images, footnotes, tracked changes and complex page layouts may not be preserved.

### Gemini document assistant
- Ask questions about the document currently open in the reader.
- Generate document and chapter summaries.
- Export summaries to a new Notia note, with PDF export available.
- The assistant is optional and requires your own Google AI Studio API key.

Notia uses the **Gemini 3.5 Flash Lite** model through Google's Interactions API. The assistant is designed to base its answers on the open document, but AI-generated answers can still be incomplete or incorrect.

**Privacy:** the API key is stored in the Windows credential vault (Windows Credential Manager), not in Notia's notes database. Document text and prompts are sent to Google's API when you use Gemini. Review Google's [Gemini API terms](https://ai.google.dev/gemini-api/terms) and data-use policy before sending sensitive material. Free-tier usage is subject to Google's quotas and data-use terms. Scanned PDFs without an extractable text layer are not supported by the document assistant.

### Other tools
- Light and dark themes, with English and French interface options.
- Share files using available Windows and network sharing options.
- Password/PIN app lock and encrypted backup support.
- Privacy and convenience settings, including tray behaviour and keyboard shortcuts.

---

## Download and install

Notia is currently distributed for **Windows 10 and Windows 11**.

1. Open the [latest release](https://github.com/Rizinkovic/Notia-App/releases/latest).
2. Download the Notia Windows installer.
3. Run the installer and follow the prompts.

The installer supports English and French. If Windows displays the SmartScreen warning for an unrecognised app, verify that you downloaded the installer from this repository before choosing whether to continue.

---

## Gemini setup

1. Create an API key in [Google AI Studio](https://aistudio.google.com/app/apikey).
2. Open a PDF or DOCX document in Notia.
3. Open the Gemini assistant in the reader.
4. Paste your API key when prompted.

You can replace or remove the saved key from the assistant's settings. Keep the key private; do not paste it into source code, issues, screenshots or public repositories.

---

## Build from source

### Requirements

- Windows 10 or Windows 11
- Node.js 20 or later and npm
- Rust toolchain
- Microsoft C++ Build Tools
- WebView2 Runtime

### Build

Clone the repository and run:

```powershell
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

The GitHub Actions workflow in `.github/workflows/build.yml` can also build the Windows installer.

---

## Technology

- **Desktop runtime:** Tauri 2
- **Core:** Rust
- **Interface:** HTML, CSS and vanilla JavaScript
- **Document support:** PDF.js and document-specific parsers
- **Math rendering:** KaTeX
- **AI assistant:** Google Gemini API

---

## Project status

Notia is actively developed. Features and supported document formats may change between releases. The Gemini integration and recent document-reader changes are under review in [pull request #11](https://github.com/Rizinkovic/Notia-App/pull/11); check the [releases page](https://github.com/Rizinkovic/Notia-App/releases) for the version available to install.

## Contributing and feedback

Bug reports and feature requests are welcome through [GitHub Issues](https://github.com/Rizinkovic/Notia-App/issues). When reporting a problem, include your Windows version, Notia version and clear reproduction steps. Never include API keys, passwords or private documents.

## License

This project is distributed under the MIT License. See [LICENSE.txt](LICENSE.txt).

---

Made by [Song Richard](https://srichard.site).
