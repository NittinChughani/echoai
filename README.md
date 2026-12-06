<p align="center">
  <img src="assets/echo-banner.svg" alt="ECHO AI — Ideas start here. Free, open-source AI chat website." width="100%" />
</p>

<h1 align="center">ECHO AI</h1>

<p align="center">
  <strong>Ideas start here.</strong><br/>
  A free, no-signup AI and file workspace with four assistant modes, a video generation tool, chat search, saved conversations, Dark/Light appearance, and local document tools.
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

**ECHO AI** is a free, browser-based chatbot designed around a simple idea: useful AI should be easy to access. Open the site, choose **Vazel 1 Flash**, **Vazel 1**, **Vazel 1 Pro** or **Vazel 1 Code**, ask a question, brainstorm an idea, or work through a problem — no login required.

It's a real web project built with HTML, CSS, and vanilla JavaScript, hosted on GitHub Pages. Visitors don't need an account or a local installation.

## <a id="features"></a>Features

| A focused chat experience | Tools that make it useful |
| :--- | :--- |
| **Instant access** — start chatting without signing up | **Conversation history** — revisit chats saved in your browser |
| **Dark / Light mode** — switch instantly from the top bar | **Chat search** — locate earlier conversations |
| **Responsive layout** — use it on desktop or mobile | **Copy & regenerate** — make responses easier to reuse |
| **Streaming replies** — watch responses arrive as they are generated | **Custom instructions** — personalize response style |
| **Four AI modes** — Quick, Balanced, Advanced and Developer | **Markdown export** — take a conversation with you |
| **Smart recovery** — automatic retry for temporary connection failures | **Optional model fallback** — clearly labeled responses and manual retry |

### ECHO in action

Focused, high-resolution captures of real ECHO feature panels. Example conversations, documents, and research use synthetic demonstration data, not private accounts. Screenshots are framed without cutting or retouching interface content.

**Four Vazel modes** — choose the right model for the next reply.

<p align="center">
  <img src="assets/screenshots/models.png" alt="Complete model picker showing Vazel 1 Flash, Vazel 1, Vazel 1 Pro and Vazel 1 Code" width="384" />
</p>

**File Intelligence** — inspect a document in Lens, select its sections with Focus, and choose a transformation.

<p align="center">
  <img src="assets/screenshots/file-intelligence.png" alt="Complete Lens and Focus workspace including file list, document preview, section selection and transformation controls" width="850" />
</p>

**Canvas** — edit sample data, preview the chart and export the visualization from the same panel.

<p align="center">
  <img src="assets/screenshots/canvas-chart.png" alt="Full Canvas editor, chart preview and sample data table" width="784" />
</p>

**Deep Research** — see progress, the complete example report, citations and export controls together.

<p align="center">
  <img src="assets/screenshots/deep-research.png" alt="Deep Research with completed progress stages, example report, linked references and export controls" width="850" />
</p>

### ECHO Studio

Neutral-black Dark mode with selective jade accents, and the existing light jade-accented appearance, a persistent desktop sidebar collapse, compact quick actions, optional wide reading, and a consolidated file-tools menu. The service status panel reports gateway connectivity rather than promising model availability.

- Rename and pin conversations, grouped by date; delete through a themed confirmation dialog. New saved chats get a local topic label immediately, then one best-effort Quick-model title request after a successful first reply. The title request uses a bounded question/answer excerpt (no file excerpts or file-based answers), does not delay the main response, is not retried, and consumes a small additional share of the free provider allowance. Temporary chats and manual names are excluded. Identifiable legacy auto-truncated titles are migrated locally.
- **Branch:** fork an earlier message into a new saved conversation. Edit & resend creates a separate branch for text-only user messages; file-based edits require reattachment. Active file workspaces are not copied to a branch.
- **Highlights:** bookmark responses in saved chats and jump back to them. Highlights are kept with the saved conversation; deleting it or exceeding the local history bounds removes its saved bookmarks.
- **Command palette:** Ctrl/Cmd+K opens searchable commands and saved chats. Workspace tools are grouped below Preferences, leaving conversation history and its title filter directly below New conversation.
- **Find in conversation:** click the search icon in an open chat or press Ctrl/Cmd+F. Find literal words or phrases in user and assistant messages, including rendered code; highlighted matches support previous/next and Enter/Shift+Enter. Search is local, case-insensitive, and works in temporary chats. It does not search other chats or unrendered file contents.
- **Temporary chat:** conversation content is kept in memory only and discarded on exit or reload. Prompts still go to the AI provider; explicitly saved Replay workflows and preferences remain independent.

### Video Generation in Chat

Select **Create video** from the composer’s + menu and send a normal chat message. Default output: 10 seconds, 720p, 16:9, 30 FPS. Specify duration (1–30 seconds), resolution (720p/1080p/1440p/2160p), aspect (16:9/9:16/1:1), or FPS (24/30/60) in the brief. The collapsed activity disclosure shows the current stage, elapsed time and live rendering percentage/ETA; expand it to see real preparation, AI requests, validation, frame counts and packaging. Rendering ETA is measured from completed frames. No shell commands are run in the public browser. The result is a playable local WebM attachment. The motion-film director uses content-aware animated objects (stylized interfaces, conversations, document stacks, filmstrip panels, signal flows and waveforms), varied shot durations and compositions, word-by-word typography and overlapping directional wipes. It avoids on-screen scene counters and progress bars. It remains a constrained procedural animation system, not arbitrary AI-generated code or realistic footage. Existing validated compositions can be re-rendered with the new director. Saved chats retain the validated composition (not video bytes); render again without AI after reload. Temporary chats discard their data on exit. Attachments are not currently supported for video briefs.

**Owner deployment:** update the Cloudflare Worker with `cloudflare/worker.js`. Its dedicated video task uses Llama 3.1 Quick with non-streaming JSON Schema output, fixed server-side validation and bounded retries. Old Workers remain usable for text chat but video mode explicitly requests the upgrade. AI usage shares the existing free allowance; the browser renders locally using WebCodecs and compatible hardware. No added billing or hosted renderer.

**HyperFrames integration:** the result's HyperFrames source button exports a timed, self-contained HTML composition with finite CSS animations and no AI-generated JavaScript. Place the exported `index.html` in a project directory and run the official HyperFrames CLI (Node.js 22+, FFmpeg and Chrome required). The exported HTML is an alternate editable composition, not a pixel-identical copy of the local Canvas output. ECHO's public website still encodes locally, not through the full HyperFrames CLI. See `scripts/render-hyperframes.cjs` for the optional local MP4 integration. ECHO generates motion graphics, not realistic AI footage or sound.

### ECHO Motion

The welcome waveform plays its initial entrance, then replays when hovered, tapped or keyboard-activated. The sidebar mark is static on page load and animates only on interaction. Both respect reduced-motion settings. The sidebar logo animates on hover and returns to the existing home view when clicked; the top-bar Home button does the same.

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

**Vision deployment:** the existing production Worker accepts text. Local OCR works with it. The updated Worker source adds a capability flag and a bounded single-image multimodal request using Balanced or Developer when Developer is selected. To enable actual scene/diagram analysis, deploy the updated `cloudflare/worker.js` to the existing Worker, then test image inference. The website automatically checks `/api/health`; it sends image pixels only if the new Worker reports vision support. A request can contain one selected image, and unreadable selected files must be deselected or processed with OCR before sending. Vision inference must be verified live, and remains subject to provider availability and quotas.

### Choose your AI mode

| ECHO mode | Best suited for | Default hosted model |
| :--- | :--- | :--- |
| **Vazel 1 Flash** | Everyday questions, short explanations and drafts | `@cf/meta/llama-3.1-8b-instruct-fast` |
| **Vazel 1** | Longer answers, coding questions and more involved tasks | `@cf/google/gemma-4-26b-a4b-it` |
| **Vazel 1 Pro** | Complex reasoning, mathematics and engineering | `@cf/openai/gpt-oss-120b` |
| **Vazel 1 Code** | Coding, debugging, technical and image analysis | `@cf/qwen/qwen3.8-27b` |

Advanced uses the Responses API with low/medium/high reasoning effort (medium default). Developer uses chat completions with low reasoning effort and a 4,096-token completion budget. Advanced budgets are 3,072/4,096/6,144 tokens including reasoning. Both accept text prompts up to 12,000 characters and up to 36,000 characters of recent context (14 messages); these are ECHO limits, not the native model context sizes. Developer supports native Qwen image analysis. Balanced retains its existing vision support. Advanced remains text-only; if an image is selected in Advanced or Quick, the existing Balanced vision routing applies. Developer image requests are retried on Developer only. The updated Worker reports developerVision in health and is required for native Developer vision. The `/api/advanced-chat` route requires the updated Worker; older deployments return an explicit upgrade message, not a mislabeled Quick response. Reasoning traces are not displayed or saved. Automatic recovery respects quota and permission errors and labels any alternate model. The four modes share the existing daily allowance; no paid plan or new key is enabled. Live model availability and inference require owner deployment and verification.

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
| AI inference | Cloudflare Workers AI (Quick, Balanced, Advanced and Developer) |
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

### Opening Lens & Focus

Lens & Focus is available from the composer’s + menu and command palette even before attaching files. Open it to choose files directly; the empty state becomes the existing Lens preview and Focus controls when a file is loaded. OCR and file parsing remain local, and only selected excerpts or a supported visual region are sent with an AI request. Busy states still protect active file operations and AI generation.

### Vazel workspace update (review branch)

The model picker uses Vazel 1 Flash, Vazel 1, Vazel 1 Pro and Vazel 1 Code without displaying underlying model names in the selector. The provider mappings above remain documented for open-source transparency. The + menu contains Create video and Create image, with an active creative-mode chip and a return-to-chat control. The image UI and FLUX route are staged behind authenticated access, a mandatory rate-limit binding, prompt screening and an explicit owner enable flag. Results are downloadable in the current page session; original image bytes are not persisted. Voice dictation uses Cloudflare Whisper exclusively for verified accounts, inserting editable text into the composer without sending automatically with one-time per-account browser consent (revocable in Preferences) and a 60-second recording limit; guests can use browser dictation. The nine-bar ECHO listening animation distinguishes microphone access, active recording and transcription. The app does not persist audio; an interrupted transcription can be retried once using the same in-memory recording, discarded after two minutes or on cancellation/account change. Shared free AI quotas apply. The existing welcome screen is accessible through Home and the sidebar brand. No paid services have been enabled.

The optional Google OAuth upgrade uses Firebase Authentication (ECHO's dedicated Spark project), server-side Google Identity Toolkit ID token validation and a Cloudflare Durable Object trial counter. Guest access permits ten basic AI requests or fifteen minutes, whichever comes first; the counter is keyed to the trusted ingress IP (shared networks may reach the limit together). Provider quotas apply to everyone. See [AUTH_DEPLOYMENT.md](AUTH_DEPLOYMENT.md) for required free-plan configuration. Google sign-in is available in the optional rollout; guest enforcement remains off pending real-account testing. No service account credentials or Google OAuth secrets belong in public files. Signed-out visitors sign in from the top bar; signed-in visitors manage their account from the sidebar. The profile panel stores a display name, optional age and resizable/uploadable/removable picture locally per account, with read-only Google email. Account deletion requires typing DELETE; Firebase enforces recent login and users with an old session must sign out and back in first. Deletion clears the local profile and Firebase identity but not local conversations. Preferences describe both video and staged image generation.

Account rollout: Google sign-in uses a centered branded button, explicit account verification retry, and redacted service diagnostics and a Workers-compatible account lookup that rejects upstream redirects. Cloud transcription requires a verified Google session and retries account verification before showing a voice-specific error. The Firebase browser API key is public project configuration, not a deployment credential; restrict it to the required Firebase services. See [AUTH_DEPLOYMENT.md](AUTH_DEPLOYMENT.md).

### ECHO Studio — local workspace expansion
The Workspace menu opens ECHO Studio: project-specific conversations, instructions and small explicit text references; archive and trash; reusable prompts; opt-in manually editable memory; heuristic model selection; and guided study instructions. Assistant messages open a side-by-side Canvas (text/code, isolated static HTML, simple edge diagrams and numeric bar charts), read aloud through browser speech synthesis, or preserve up to five versions when regenerating the latest text response. Existing edit-and-branch preserves the original. Export supports Markdown, TXT, JSON, basic OOXML Word files and browser Print / Save as PDF. Share links encode a bounded text-only snapshot in the URL fragment; no server publication or revocation once shared. Limited English Wikipedia reference search returns linked sources from up to three explicit searches, with a draft report prompt. This is not broad web search. Installability uses a public-shell-only service worker; AI still needs connectivity. Video scene editing supports local re-rendering with editable text, layout, motion, accent and scene order. Image Studio controls are staged: style, fullscreen, and explicitly labeled local aspect-ratio cropping. A separate fail-closed image output review is added, but image generation is disabled pending real moderation and provider tests. Guest enforcement is enabled in deployment configuration with live readiness and restricted-route checks plus a rollback step on failure. Cloud sync and broader search remain unverified. No paid services or landing page redesign.

### Studio research and encrypted backups (staged)
Reference research includes Crossref publication metadata and Wikipedia excerpts, with separate source labels, bounded sequential lookups and partial-service failures surfaced. It does not claim to search the entire web or read full scholarly articles. The encrypted snapshot implementation uses AES-GCM with a fresh salt/IV, PBKDF2-SHA256 and a separate user passphrase. It supports explicit upload, restore as new local chat copies, and deletion; it includes only profile and conversation text, not automatic sync. The Worker derives storage identity from the verified Google account and stores only a bounded ciphertext envelope in existing SQLite Durable Object storage. Cloud backup stays disabled until live isolation, deletion and free-plan tests are completed. Static HTML preview rejects non-allowlisted elements and foreign namespaces. Additional motion is reduced-motion aware.

### Creative tools and selective sharing
Canvas now offers signed bar charts, line charts, directed graph previews with merged nodes, accessible text/table alternatives, SVG download, and Word or browser PDF export of the editor text. Video Studio adds a scrub-able canvas timeline, live scene preview, and relative duration weights that affect the final renderer; total video duration is preserved. Share links are created only from explicitly selected messages and a user-chosen title. Optional GDELT recent-news reference search returns headline metadata and external links; the original articles are not fetched, and results are rate-limited and may be unavailable. The three-source reference tool is still not full-web browsing. Additional reduced-motion-aware accents are applied to Studio controls without changing the welcome screen.

### Diagram modes, scene alternatives and local data controls
Canvas adds a bounded indented mind-map outline and JSON UML class diagrams with association, inheritance, dependency, aggregation and composition links. Source text is available alongside SVG previews and can be exported; this is not an arbitrary executable diagram language. Video Studio can request alternative content for one scene through the existing structured composition endpoint for verified accounts; users explicitly select a replacement, other scenes and the selected scene's duration weight remain intact, and rendering is still local. Requests are cancellable and do not automatically replace the scene. Research reports now use up to five explicitly selected references. Export & privacy includes typed DELETE confirmation for all local conversation history and current-account profile export. Canvas, scene requests and audio reading are cleared on conversation navigation/account transitions. Shared browser storage remains visible to other people using the same browser origin; cloud backup and image activation are still staged.

### Account-local workspaces
After Google sign-in, conversations (including versions, archive and trash), preferences/custom instructions, Studio projects, memory, prompts and Replay workflows use distinct local storage keys per Firebase UID. The pre-isolation browser history is retained in the signed-out workspace, never silently assigned to a new account. Sign out to access legacy history; export it before deletion if needed. Account switching stops pending generation, clears media, file sessions, draft content and open workspace views. Confirmed account deletion removes the selected account's local workspace and profile; other accounts and guest history remain. This is UI-level isolation on a shared origin, not encryption or protection against a person with browser storage access. Cloud backups remain staged and disabled.

### Encrypted file portability and backup revision guards
The Cloud backup tab also offers local encrypted `.echo` file export/import without enabling a cloud service. AES-GCM files use a separate passphrase; signed-in snapshots bind to the same account, guest snapshots to the signed-out workspace. Restoring imports new text-only conversation copies and optionally replaces the account-local profile, subject to storage limits. No passphrase or plaintext is sent to ECHO for this file operation. Staged cloud writes and deletes now require an observed revision, preventing stale updates from overwriting a newer snapshot. Account-data purge requires recent verified sign-in. Cloud backup and image flags are unchanged. Additional non-landing-page motion includes clipboard-success confirmation, icon rollover and controlled expansion feedback.

### Deep Research
Verified accounts can run a bounded, one-click research workflow: AI plans up to three public queries, the browser retrieves Wikipedia excerpts and Crossref metadata (optional GDELT headlines), then AI drafts a structured report using numeric source IDs. The backend validates IDs and the browser constructs clickable links from the original retrieved references. Reports can be downloaded as Markdown or opened in Canvas. Search and synthesis are cancellable, normally using two AI calls and a small source set. If an allowed report fails validation, one bounded report retry is permitted. The backend accepts exact in-range integer IDs (including unambiguous numeric strings or bracketed strings) and constrains the report schema to the retrieved IDs. If both allowed report attempts fail validation, ECHO displays a clearly labeled reference-only result without unsupported synthesized findings. Safety refusals and invalid decisions are never overridden. This is multi-source reference research, not comprehensive web browsing or full article review. No new keys, subscriptions, or cloud data stores are required.

### Live feedback fixes
The welcome suggestion cards were removed, preserving the existing logo, tagline and composer. Restricted guest model and creative controls are disabled and visually muted; cloud-only voice requires verified sign-in. Native browser speech recognition is removed; recording consent, Whisper retry and editable text are retained. During streaming ECHO follows the bottom only while the reader is near it, preserving the scroll position during new chunks and final rendering. Deep Research uses an explicit allow/refuse schema rather than treating arbitrary refusal-field text as a rejection; planning/report errors identify the stage. Safety refusals remain enforced. Live AI behavior requires retesting after deployment.

Deep Research now shows a persistent three-stage progress panel, animated report skeleton and disabled Researching button while work is active. Search queries remain expandable, with report completion, cancellation and failure reflected in the same status panel. Motion honors reduced-motion settings; no artificial percentage, delay or extra AI request is introduced.

The sign-in dialog no longer displays the redundant footer about free AI provider limits; provider limits and local-workspace privacy remain documented elsewhere.

### Controlled cloud backup pilot
During the initial pilot, global cloud uploads remained disabled. An optional server-side `ECHO_BACKUP_PILOT_UIDS` secret can allow up to four explicitly chosen test-account UIDs; no client-supplied UID grants access. Authenticated snapshot reads/deletes and account-deletion preparation remain available if uploads are paused. Account deletion will not silently destroy a snapshot: explicitly delete the cloud snapshot first, then account deletion seals the empty store before Firebase deletion. If Firebase deletion fails, a still-existing pilot account can reopen the empty store after a five-minute cooling period and a new verified login. This is a manual encrypted snapshot feature, not automatic synchronization. Account deletion outside ECHO is not automatically propagated to storage. The retention release below limits new snapshots' lifetime. No live accounts are used in automated tests.

### Encrypted cloud backup release
The verified-account pilot was manually tested by the owner for upload, restoration, wrong-passphrase rejection, and deletion. New explicitly consented uploads expire 30 days after upload or replacement; reads never renew that expiry. SQLite alarms remove expired ciphertext even if the account is not used again, and reads also enforce expiry. Old pilot snapshots acquire an expiry on their next authenticated access. The backup panel displays the expiry date. Existing local data remains unaffected; encrypted `.echo` exports are recommended for longer-term backup. Cloudflare SQLite point-in-time recovery may retain encrypted database history for another 30 days; deleting a snapshot removes it from active application storage, not all provider recovery history immediately. Direct external Firebase deletion is not an instant cloud erasure event. Global uploads are enabled for verified accounts only after CI, including a local SQLite runtime alarm test, and live deployment health/access checks. No automatic synchronization, paid service, or image activation is introduced.

### Adjustable sidebar
On desktop, hover near the right edge of the conversation sidebar and drag the highlighted divider to resize it. Width is remembered on this browser, bounded to 240–420 px and constrained on smaller desktop screens. Keyboard users can focus the separator, use Left/Right or Home/End, and double-click resets the original responsive default. Collapse/restore and the mobile drawer retain their existing behavior. No account or backend changes are required. Image generation stays disabled pending validated output moderation.

### Image pipeline verification
Image Studio and the Worker integration remain staged (`ECHO_IMAGE_ENABLED=0`). Both prompt and generated-output review must return an exact affirmative boolean verdict; malformed, extra-field or negative decisions block output. JPEG responses must also have valid boundary markers. The separate main-only image-readiness workflow performs one fixed benign image through the production Worker logic in a local synthetic-auth fixture, using the existing deployment credentials for provider inference if their scope permits. It logs stage status only and never saves or publishes the generated image. This checks live model/format compatibility, not comprehensive moderation accuracy. No public image activation, new permissions, or billing changes are included.

The initial direct REST compatibility probe failed with HTTP 401 before reaching FLUX. It is replaced by a localhost-only Wrangler development fixture with a real remote Workers AI binding, using the existing credentials. It makes at most one fixed landscape request sequence and returns only diagnostic stage status. It does not deploy a Worker or change production activation flags. Remote development permissions may still be required; no token scope expansion is performed. A passing fixture does not certify moderation for arbitrary prompts.

Image generation is visibly marked **Coming soon** and disabled for both guests and verified accounts while the backend capability is unavailable. The UI fails closed until a successful health response explicitly advertises image generation; direct selection and regeneration are also blocked. Signing in does not unlock an unreleased feature. README screenshots use actual cropped UI components with synthetic data and are published by a main-only job after both regression checks pass. No full-page captures are included.

### Lost Signal error experience
A graphite-and-jade waveform, matching ECHO's branding, appears on the custom GitHub Pages `404.html` and the reusable `error.html?code=503` display page. The in-app template shows the actual HTTP status from chat, video design, image requests, Deep Research, cloud backup and gateway health when available; network-only failures receive descriptive labels instead of fabricated HTTP numbers. Cancelled chats retain the existing stopped state, successful partial answers remain preserved, and retries stay in the original workspace. GitHub Pages serves custom 404s; it cannot replace arbitrary HTTP errors generated by the hosting platform itself, and the generic display page is not a server-side HTTP status handler.
