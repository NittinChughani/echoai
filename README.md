<p align="center">
  <img src="assets/echo-banner.svg" alt="ECHO AI — Ideas start here. Free, open-source AI chat website." width="100%" />
</p>

<h1 align="center">ECHO AI</h1>

<p align="center">
  <strong>Ideas start here.</strong><br/>
  An open-source AI workspace for everyday questions, coding, studying, research and working with files.
</p>

<p align="center">
  <a href="https://chatecho.vercel.app/"><img alt="Launch ECHO" src="https://img.shields.io/badge/LAUNCH_ECHO-236C51?style=for-the-badge&logo=googlechrome&logoColor=white"/></a>
  <a href="https://github.com/NittinChughani/echoai"><img alt="Open source" src="https://img.shields.io/badge/OPEN_SOURCE-171923?style=for-the-badge&logo=github&logoColor=white"/></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/LICENSE-MIT-16A085?style=for-the-badge"/></a>
</p>

<p align="center">
  <a href="https://chatecho.vercel.app/"><b>Try ECHO</b></a>
  &nbsp;·&nbsp;
  <a href="#features">Features</a>
  &nbsp;·&nbsp;
  <a href="#inside-echo">Inside ECHO</a>
  &nbsp;·&nbsp;
  <a href="#run-locally">Run locally</a>
  &nbsp;·&nbsp;
  <a href="#creator">Creator</a>
</p>

---

## About ECHO

ECHO is a browser-based AI workspace built with HTML, CSS and vanilla JavaScript. You can start a conversation, work through a coding problem, explore a document or organize your ideas without installing an app.

Basic chat is available to guests within a limited trial. Sign in with Google to access the account-based tools. ECHO uses third-party AI models through Cloudflare Workers AI, so responses depend on provider availability and usage limits.

## Features

| Chat | Workspace |
| :--- | :--- |
| Four Vazel modes and streaming replies | Projects, prompt library and optional memory |
| Search, rename, pin, archive and branch chats | Canvas for documents, code, charts and diagrams |
| Edit, regenerate and bookmark responses | File attachments, Lens & Focus and Replay workflows |
| Dark and light themes; adjustable sidebar | Deep Research with linked references |
| Temporary chats and custom instructions | Video motion graphics and voice dictation |
| Export chats and share selected messages | Encrypted backup and local data controls |

### Choose your model

| Mode | Best for | Hosted model |
| :--- | :--- | :--- |
| Vazel 1 Flash | Quick questions and everyday tasks | `@cf/meta/llama-3.1-8b-instruct-fast` |
| Vazel 1 | Detailed answers and more involved tasks | `@cf/google/gemma-4-26b-a4b-it` |
| Vazel 1 Pro | Complex reasoning and problem-solving | `@cf/openai/gpt-oss-120b` |
| Vazel 1 Code | Programming, debugging and technical work | `@cf/qwen/qwen3.8-27b` |

Vazel is ECHO's naming for its selectable modes, not a set of independently trained AI models.

## Inside ECHO

<table>
  <tr>
    <td width="68%" align="center" valign="middle">
      <b>Memory &amp; Study</b><br/>
      <img src="assets/screenshots/memory-study.png" alt="ECHO Studio memory settings and notes" width="460" /><br/>
      <sub>Keep useful notes for future conversations.</sub>
    </td>
    <td width="32%" align="center" valign="middle">
      <b>Model picker</b><br/>
      <img src="assets/screenshots/model-picker.png" alt="Four selectable Vazel AI modes" width="240" /><br/>
      <sub>Choose the right mode for your task.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" valign="middle">
      <b>Canvas</b><br/>
      <img src="assets/screenshots/canvas-line-chart.png" alt="Canvas editor with document, diagram and chart options" width="460" /><br/>
      <sub>Edit documents, code, charts and diagrams.</sub>
    </td>
    <td align="center" valign="middle">
      <b>File &amp; creative tools</b><br/>
      <img src="assets/screenshots/creative-tools.png" alt="Composer menu with file attachments, Lens and Focus, Replay and creative tools" width="164" /><br/>
      <sub>Open tools directly from the chat.</sub>
    </td>
  </tr>
</table>

<p align="center">
  <b>Dark mode</b><br/>
  <img src="assets/screenshots/dark-mode.png" alt="ECHO welcome screen in dark mode" width="100%" /><br/>
  <sub>A darker workspace with jade accents.</sub>
</p>

<p align="center">
  <b>Light mode</b><br/>
  <img src="assets/screenshots/light-mode.png" alt="ECHO welcome screen in light mode" width="100%" /><br/>
  <sub>A bright, clean workspace with the same tools.</sub>
</p>

<p align="center">
  <b>Voice dictation</b><br/>
  <img src="assets/screenshots/voice-dictation.png" alt="ECHO composer while Whisper is listening" width="720" /><br/>
  <sub>Speak your message and edit the transcription before sending.</sub>
</p>

### Work with files and research

Attach up to four files (12 MB each), including PDFs, Office documents, spreadsheets, code and images. Lens helps you inspect a file; Focus lets you choose the relevant sections. Replay saves reusable workflows. File extraction happens in the browser, and selected excerpts or supported images may be sent to the AI provider.

Deep Research gathers a small set of references from Wikipedia and Crossref, with optional news headline metadata from GDELT. It produces a structured report with source links. It is not a comprehensive web search or full scholarly article review.

### Your workspace

Canvas lets you edit text and code, preview static HTML, create charts, mind maps and UML diagrams, and export your work. Memory notes are manually entered and optional; temporary chats do not use them. ECHO Studio also includes projects, reusable prompts, archive and trash, and privacy controls.

Video creation produces locally rendered motion graphics, rather than realistic footage or audio. Image generation is marked **Coming soon**. The staged integration uses one hosted open-weight model, Z-Image Turbo, through Pollinations; it is not enabled until a free-credit-only provider key, live compatibility and safety checks are verified. Cloudflare still handles chat, voice and independent image safety checks.

### Privacy

Vercel Web Analytics measures production website traffic; the legacy GitHub Pages site retains Cloudflare Web Analytics. ECHO does not instrument chat content or account activity as analytics events. Production analytics respects supported browser privacy signals. See [analytics setup and dashboard](ANALYTICS.md).

Conversations and preferences are stored in your browser, separately for each signed-in account. This is local workspace separation, not encryption of browser storage. AI requests are processed externally; avoid submitting confidential information. Verified accounts can manually create encrypted cloud snapshots with a separate passphrase and a 30-day expiry. There is no automatic cloud sync. Shared conversation links contain readable text.

## Run locally

### 1. Install the prerequisites

- [Git](https://git-scm.com/) to clone the repository.
- [Python 3](https://www.python.org/) to serve the static frontend, or use VS Code with Live Server instead.
- [Node.js](https://nodejs.org/) 22 or newer and npm if you want to run the full development checks or configure the Worker.

The frontend does not require a build step or an npm installation.

### 2. Clone and start ECHO

Open a terminal and run:

```bash
git clone https://github.com/NittinChughani/echoai.git
cd echoai
python -m http.server 8765 --directory docs
```

On systems where Python is installed as `python3`, use `python3 -m http.server 8765 --directory docs`. On Windows, `py -m http.server 8765 --directory docs` is another option.

Visit **http://127.0.0.1:8765** in your browser. Keep the terminal running; press Ctrl+C to stop the server.

Alternatively, open the repository in VS Code, install Live Server and launch `docs/index.html`. Avoid opening the HTML directly using a `file://` URL.

### 3. Configure your own AI backend

You can explore the interface and local workspace without setting up a backend. Live AI requests and account tools need additional configuration. The production Worker restricts browser requests to its approved site origin, so do not assume that the deployed endpoint will accept localhost requests.

For an independent installation:

1. Create your own Cloudflare Workers project with Workers AI enabled. Review [wrangler.toml](wrangler.toml) and change the Worker name, account-specific Firebase settings and activation flags for your test environment. Keep unreleased image generation disabled.
2. From the repository root, authenticate and start a development Worker:

   ```bash
   npx wrangler@4.171.0 login
   npx wrangler@4.171.0 dev
   ```

   Follow Wrangler's instructions for remote AI bindings if required. AI inference uses your Cloudflare account and its allowance.
3. In your local copy of [cloudflare/worker.js](cloudflare/worker.js), configure the permitted frontend origin to match the exact local server address. Do not weaken the deployed production origin checks.
4. In [docs/config.js](docs/config.js), set `PROVIDER` to `cloudflare` and `API_BASE` to the Worker origin printed by Wrangler (normally `http://127.0.0.1:8787`). Do not append `/api/chat`.
5. If using sign-in, create your own Firebase web app, enable Google authentication, authorize your development hostname and set the matching Firebase configuration and Worker variables. Follow [AUTH_DEPLOYMENT.md](AUTH_DEPLOYMENT.md) for bindings, authentication and deployment requirements. Never put private credentials or Cloudflare tokens in frontend files.
6. Restart the development server if needed, reload the frontend and verify gateway health, an ordinary chat request and any account-based features you enabled.

See the [Cloudflare setup guide](OPTIONAL_CLOUDFLARE_BACKUP.md) for background. The checked-in Worker and Wrangler configuration are the reference for current bindings. No live backend setup is required for the mocked browser tests below.

### 4. Run the tests

From the repository root, run the unit tests:

```bash
node --test tests/*.test.cjs
```

For the SQLite snapshot retention test:

```bash
npm install --no-save --no-package-lock wrangler@4.171.0
node tests/backup-runtime.cjs
```

For browser tests, install Playwright and Chromium:

```bash
npm install --no-save --no-package-lock --ignore-scripts @playwright/test@1.56.1
npx playwright install chromium
```

Start the Python server from step 2 in a separate terminal, then run:

```bash
npx playwright test tests/motion-browser.spec.cjs --workers=1 --reporter=line
npx playwright test tests/feature-gallery.spec.cjs --workers=1 --reporter=line
```

The browser checks mock AI responses, so they do not require production credentials or establish live AI availability. Linux environments may need Chromium system dependencies (`npx playwright install chromium --with-deps`).

### 5. Publish your own copy

Fork the repository and open **Settings → Pages**. Select **Deploy from a branch**, choose `main` and the `/docs` folder, then save. Configure your own backend and its allowed origin before offering live AI features.

## Technology

| Layer | Technology |
| :--- | :--- |
| Frontend | HTML, CSS, vanilla JavaScript |
| Hosting | GitHub Pages |
| Backend and AI | Cloudflare Workers, Workers AI |
| Authentication | Firebase Authentication |
| Local storage | Browser localStorage |
| Tests | Node.js, Playwright, Wrangler |

<details>
<summary><b>Project structure</b></summary>

```text
echoai/
├── docs/                 # Frontend, configuration and workspace tools
├── cloudflare/           # Worker backend
├── assets/               # README artwork
├── tests/                # Unit and browser tests
├── scripts/              # Development utilities
├── .github/workflows/    # CI and deployment workflows
├── wrangler.toml         # Worker configuration
├── AUTH_DEPLOYMENT.md
├── OPTIONAL_CLOUDFLARE_BACKUP.md
├── LICENSE
└── README.md
```

</details>

## Creator

ECHO was created by [Nittin Chughani](https://github.com/NittinChughani), a Computer Science & Engineering student and digital creator from Pakistan.

Other projects: [GearEx](https://github.com/NittinChughani/gearex) · [C programming](https://github.com/NittinChughani/C-CODE-BASIC-TO-ADVANCE) · [C++ OOP](https://github.com/NittinChughani/OOPS-IN-C-PLUS-PLUS).

## License and contributions

ECHO is open source under the [MIT License](LICENSE). Suggestions, bug reports and contributions are welcome through [GitHub Issues](https://github.com/NittinChughani/echoai/issues).

<p align="center"><sub>Made to be useful, built to be shared.</sub></p>
