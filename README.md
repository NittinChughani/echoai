<p align="center">
  <img src="assets/echo-banner.svg" alt="ECHO AI — Ideas start here. Free, open-source AI chat website." width="100%" />
</p>

<h1 align="center">ECHO AI</h1>

<p align="center">
  <strong>Ideas start here.</strong><br/>
  A free, no-signup AI and file workspace with two assistant modes, saved conversations, Dark/Light appearance, and local document tools.
</p>

<p align="center">
  <a href="https://nittinchughani.github.io/echoai/"><img alt="Launch ECHO" src="https://img.shields.io/badge/LAUNCH_ECHO-236C51?style=for-the-badge&logo=googlechrome&logoColor=white"/></a>
  <a href="https://github.com/NittinChughani/echoai"><img alt="Open source" src="https://img.shields.io/badge/OPEN_SOURCE-171923?style=for-the-badge&logo=github&logoColor=white"/></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/LICENSE-MIT-16A085?style=for-the-badge"/></a>
</p>

<p align="center">
  <a href="https://nittinchughani.github.io/echoai/"><b>Try ECHO</b></a>
  &nbsp;·&nbsp;
  <a href="#features">Explore features</a>
  &nbsp;·&nbsp;
  <a href="#how-it-works">How it works</a>
  &nbsp;·&nbsp;
  <a href="#creator">Meet the creator</a>
</p>

---

## Built for the conversation, not the setup

**ECHO AI** is a free, browser-based chatbot designed around a simple idea: useful AI should be easy to access. Open the site, choose **ECHO Quick** or **ECHO Balanced**, ask a question, brainstorm an idea, or work through a problem — no login required.

It's a real web project built with HTML, CSS, and vanilla JavaScript, hosted on GitHub Pages. Visitors don't need an account or a local installation.

## <a id="features"></a>Features

| A focused chat experience | Tools that make it useful |
| :--- | :--- |
| **Instant access** — start chatting without signing up | **Conversation history** — revisit chats saved in your browser |
| **Dark / Light mode** — switch instantly from the top bar | **Chat search** — locate earlier conversations |
| **Responsive layout** — use it on desktop or mobile | **Copy & regenerate** — make responses easier to reuse |
| **Streaming replies** — watch responses arrive as they are generated | **Custom instructions** — personalize response style |
| **Two AI modes** — ECHO Quick and ECHO Balanced | **Markdown export** — take a conversation with you |
| **Smart recovery** — automatic retry for temporary connection failures | **Optional model fallback** — clearly labeled responses and manual retry |

### ECHO Studio

Neutral-black Dark mode with selective jade accents, and the existing light jade-accented appearance, a persistent desktop sidebar collapse, compact quick actions, optional wide reading, and a consolidated file-tools menu. The service status panel reports gateway connectivity rather than promising model availability.

- Rename and pin conversations, grouped by date; delete through a themed confirmation dialog. New saved chats get a local topic label immediately, then one best-effort Quick-model title request after a successful first reply. The title request uses a bounded question/answer excerpt (no file excerpts or file-based answers), does not delay the main response, is not retried, and consumes a small additional share of the free provider allowance. Temporary chats and manual names are excluded. Identifiable legacy auto-truncated titles are migrated locally.
- **Branch:** fork an earlier message into a new saved conversation. Edit & resend creates a separate branch for text-only user messages; file-based edits require reattachment. Active file workspaces are not copied to a branch.
- **Highlights:** bookmark responses in saved chats and jump back to them. Highlights are kept with the saved conversation; deleting it or exceeding the local history bounds removes its saved bookmarks.
- **Command palette:** Ctrl/Cmd+K opens searchable commands and saved chats. Workspace tools are grouped below Preferences, leaving conversation history and its title filter directly below New conversation.
- **Find in conversation:** click the search icon in an open chat or press Ctrl/Cmd+F. Find literal words or phrases in user and assistant messages, including rendered code; highlighted matches support previous/next and Enter/Shift+Enter. Search is local, case-insensitive, and works in temporary chats. It does not search other chats or unrendered file contents.
- **Temporary chat:** conversation content is kept in memory only and discarded on exit or reload. Prompts still go to the AI provider; explicitly saved Replay workflows and preferences remain independent.

### ECHO Motion Studio — create video

Describe an animated explainer, launch film or title sequence. Click **Create video** to generate and render it automatically; the advanced scene editor is optional. The AI returns a compact validated motion plan, with one alternate-format attempt if parsing fails. No generated JavaScript executes. Supported compositions include typography, diagrams, abstract charts, waves and geometric motifs. Select 6–30 seconds, 24/30/60 FPS, and HD, Full HD, QHD or UHD (4K), in landscape, portrait or square. Native WebCodecs encodes each frame at the requested timestamp and the local WebM writer packages the video. Export requires a compatible browser/device; unsupported encoder configurations, resource limits or timeouts are reported rather than silently lowering quality. Landscape UHD is 3840×2160; portrait is 2160×3840, square 2160×2160. Preview uses a smaller canvas. No extra cloud video API, billing setup, uploaded frames or signup; AI design requests use the existing shared allowance. Videos are silent programmatic motion graphics, not photorealistic generative footage. Save/open project JSON for editing later. WebM playback compatibility varies by player.

Video creation now has up to three sequential AI attempts, with progressive backoff, a separate per-attempt timeout and idle timeout, a bounded overall recovery window, and a final compact-format Quick-model fallback. Explicit rate limits, daily quotas and permission errors are not automatically retried. Offline recovery waits briefly for reconnection. The progress panel shows elapsed time, a rough per-attempt AI design estimate, completed-frame counts and a device-measured rendering ETA. Local rendering continues while frames make progress (90-second stall detection and a 20-minute safety ceiling); failed rendering retains the design for Render again, without spending more AI quota.

### ECHO Motion

Subtle, state-aware motion for the welcome screen, conversation turns, first streamed content, the animated custom model picker, connection feedback, file workspace, dialogs, mobile navigation and Dark/Light switching. No artificial typing delays or reanimation of saved chat history. Native browser effects respect reduced motion and do not alter the AI provider or file processing. See [motion design and tests](docs/MOTION.md).

### ECHO File Intelligence

Attach up to four files (12 MB each) using the + file-tools menu, drag and drop, or paste an image. PDFs, DOCX, PPTX, XLSX, CSV, common code/text formats, PNG, JPG and WEBP are supported. Files are parsed locally using PDF.js, JSZip and Tesseract.js loaded on demand from version-pinned CDN URLs; files are not uploaded to a storage service.

- **Attach:** previews and removable active files, with session-only file data. The workspace starts minimized; expand the compact attachment row to access file tools. Minimizing preserves attachments and selected context.
- **Lens:** local PDF/image preview, highlighted text, region selection, and optional OCR (English, Urdu, Hindi). OCR can be inaccurate; it is not object or diagram understanding.
- **Trace:** clickable source IDs matched against the exact supplied excerpts, not a guarantee of factual entailment.
- **Transform & Compare:** suggested tasks for summaries, flashcards, study guides, code, tables, and comparing up to four files.
- **Focus:** select sections/pages/slides/sheets, preview the exact excerpts for a draft. The backend receives a bounded prompt (up to 6,200 characters) and relevance-ranked excerpts; large files are not read in full. PDFs are indexed up to 60 pages; Office and text files have section/character limits. DOCX and PPTX layout and embedded pictures are not extracted; XLSX formulas are not executed.
- **Replay:** save up to 30 reusable prompt workflows locally; export/import JSON without original files. Saved prompts may contain sensitive information, so review before sharing.

Files and source snapshots remain in memory for the current page session; chat answers and attachment names remain in local chat history. While active, selected excerpts may be sent with subsequent messages. Clear/remove files to stop including them. Refreshing loses file contents and source previews. Reattach for later file analysis. Document extraction depends on the browser and CDN availability; OCR and scanned documents may require manual region selection.

**Vision deployment:** the existing production Worker accepts text. Local OCR works with it. The updated Worker source adds a capability flag and a bounded single-image multimodal request using the Balanced model. To enable actual scene/diagram analysis, deploy the updated `cloudflare/worker.js` to the existing Worker, then test image inference. The website automatically checks `/api/health`; it sends image pixels only if the new Worker reports vision support. A request can contain one selected image, and unreadable selected files must be deselected or processed with OCR before sending. Vision inference must be verified live, and remains subject to provider availability and quotas.

### Choose your AI mode

| ECHO mode | Best suited for | Default hosted model |
| :--- | :--- | :--- |
| **ECHO Quick** | Everyday questions, short explanations and drafts | `@cf/meta/llama-3.1-8b-instruct-fast` |
| **ECHO Balanced** | Longer answers, coding questions and more involved tasks | `@cf/google/gemma-4-26b-a4b-it` |

These are the **website's mode names**, not proprietary models developed by the creator. The active integration uses Cloudflare Workers AI. Availability, response quality and speed depend on the hosted models.

### Customize your workspace

Use the top-bar switch to choose **Dark or Light mode**. Your choice is saved automatically. Manage chat history, search conversations, set custom instructions and export chats to Markdown. Preferences and saved chats remain in this browser.

## <a id="how-it-works"></a>How it works

ECHO keeps the interface lightweight and the setup straightforward:

1. **Open the [live website](https://nittinchughani.github.io/echoai/).** GitHub Pages serves the static frontend from the `docs/` folder.
2. **Send a message.** The browser sends the conversation to an external hosted AI endpoint.
3. **Read, explore, and continue.** Responses appear in the chat interface; conversation history is saved in your browser's local storage.

The production configuration uses **Cloudflare Workers AI**. The website uses progressively spaced retries, waits briefly for a disconnected browser to come back online, and can try the other model if automatic fallback is enabled. One final delayed attempt is reserved for repeated transport errors only. Total recovery is bounded to 150 seconds; partial responses and explicit provider limits are not retried. The response shows the actual model used; the selected mode is unchanged. Explicit rate limits, daily quota errors and interrupted partial replies are not automatically retried. Attempts have bounded timeouts, and Stop cancels the recovery flow. For maintainers, see the [Cloudflare setup guide](OPTIONAL_CLOUDFLARE_BACKUP.md).

> [!NOTE]
> ECHO is free for visitors, but its third-party AI service has usage limits and may occasionally be unavailable. AI requests are processed by the external provider; don't send confidential information. Chat history is stored locally in your browser, not synced between devices.

## Technology

| Layer | Technology |
| :--- | :--- |
| Interface | HTML5, CSS3, vanilla JavaScript |
| Site hosting | GitHub Pages |
| AI inference | Cloudflare Workers AI (ECHO Quick and ECHO Balanced) |
| Backend | Cloudflare Worker |
| Chat storage | Browser `localStorage` |

## Development checks

Run the dependency-free unit tests with Node.js 20+:

```bash
node --test tests/*.test.cjs
```

These cover text ingestion, file selection, context limits, source IDs, workflows and state-aware motion. The [automated validation workflow](.github/workflows/motion.yml) also runs Chromium browser checks for chat streaming, interruption and errors, real local text attachments, workspace controls, theme persistence, mobile navigation and reduced motion. Browser tests use mocked AI responses; they do not consume live model quotas or establish live inference availability.

## Run your own copy

You don't need Node.js or a framework build process to explore the source.

1. Fork or clone this repository.
2. Open the `docs/` directory to explore the website's source files.
3. To publish a copy, enable **GitHub Pages → Deploy from a branch → `main` → `/docs`** in your fork's settings.

For AI configuration, see [`docs/config.js`](docs/config.js). The active backend source is in [`cloudflare/worker.js`](cloudflare/worker.js) with [setup notes](OPTIONAL_CLOUDFLARE_BACKUP.md).

<details>
<summary><b>Explore the project structure</b></summary>

~~~text
echoai/
├── docs/
│   ├── index.html         # Website
│   ├── styles.css         # Visual design and responsive styling
│   ├── motion.css         # Native motion and accessibility rules
│   ├── motion.js          # State-aware conversation and workspace effects
│   ├── app.js             # Chat interface and logic
│   ├── file-engine.js     # Local file parsing and context selection
│   ├── file-workspace.js  # Attach, Lens, Focus, Trace, Replay interface
│   ├── config.js          # AI provider configuration
│   ├── favicon.svg        # Website icon
│   └── MOTION.md          # Motion design and verification
├── assets/
│   └── echo-banner.svg    # README artwork
├── cloudflare/
│   └── worker.js          # Cloudflare AI backend
├── tests/                 # File-engine, motion and browser checks
├── .github/workflows/     # Automated validation
├── OPTIONAL_CLOUDFLARE_BACKUP.md
├── LICENSE
└── README.md
~~~

</details>

## Creator

**ECHO was created by [Nittin Chughani](https://github.com/NittinChughani)**, a Computer Science & Engineering student and digital creator from Pakistan.

ECHO is one of several independent open-source projects created to make everyday tasks and learning more accessible. Another project, **GearEx**, helps people learn programming and understand code execution step by step.

**Other open-source projects by the creator**

| Project | What it offers |
| :--- | :--- |
| **[GearEx](https://github.com/NittinChughani/gearex)** | An interactive learning platform for **7 programming languages** with guided lessons, a built-in Code Visualizer, an online Compiler, quizzes and course-completion certificates. **[Open GearEx](https://nittinchughani.github.io/gearex/)**. |
| **[C-CODE-BASIC-TO-ADVANCE](https://github.com/NittinChughani/C-CODE-BASIC-TO-ADVANCE)** | C programming practice and learning resources. |
| **[OOPS-IN-C-PLUS-PLUS](https://github.com/NittinChughani/OOPS-IN-C-PLUS-PLUS)** | Object-oriented programming work in C++. |

<p align="center">
  <a href="https://github.com/NittinChughani"><b>Explore Nittin's GitHub profile</b></a>
</p>

---

## Open source & contributions

ECHO is released under the [MIT License](LICENSE). Feel free to explore the implementation, fork the project, and suggest improvements through [GitHub Issues](https://github.com/NittinChughani/echoai/issues).

The **ECHO website and user interface** were created by Nittin Chughani. The underlying AI models and hosted inference are supplied by third parties; ECHO does not claim to have developed or trained those models.

<p align="center">
  <sub>Made to be useful, built to be shared.</sub>
</p>
