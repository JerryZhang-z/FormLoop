<p align="center">
  <img src="public/favicon.svg" width="80" height="80" alt="FormLoop folded F">
</p>

<h1 align="center">FormLoop</h1>

<p align="center"><strong>A fitness journal for deciding what to do next.</strong><br>
Track training, food and sleep. Review your week. Bring the relevant entries to an optional AI coach.</p>

<p align="center">
  English · <a href="README.zh-CN.md">简体中文</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#what-the-coach-sees">AI and privacy</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

[![Watch the 75-second FormLoop demo. Follow a personal best from the journal to a revised training plan.](docs/images/demo-en.png)][demo-video]

[demo-video]: https://jerryzhang-z.github.io/formloop/?lang=en

**[Watch online][demo-video]** · [Download MP4](https://github.com/JerryZhang-z/formloop/releases/download/v0.1.0/FormLoop-en.mp4) · [English captions](https://github.com/JerryZhang-z/formloop/releases/download/v0.1.0/FormLoop-en.srt)

The 75-second demo uses a fictional account and simulated AI responses.

<details>
<summary>View the dashboard screenshot</summary>

![FormLoop overview showing a week of weight readings, today's journal and a suggested question](docs/images/overview-en.png)

</details>

**“I trained legs yesterday and slept six hours. Should I keep tomorrow’s session?”**
Open the calendar to see what you actually did. Check your recent sleep and soreness, then review the data behind your question before sending it. If your week changes, compare a revised schedule with your current plan and choose whether to apply it.

All screenshots use fictional data. You can explore the demo without an account or API key.

## A week in FormLoop

| When | What you can do |
| --- | --- |
| After a workout | Log an exercise, duration, weight and perceived effort. Reuse a favorite and see when you beat a personal record. |
| Throughout the day | Add meals in everyday portions, supplements, sleep, soreness and body measurements. Leave unknown values blank. |
| Before the next session | Check the calendar, move a session to a free day, or mark it done or skipped. Only logged workouts count toward progress. |
| At the end of the week | Compare trends over 7, 30 or 90 days. Preview a seven-day summary and optionally request an AI report. |

<p align="center">
  <img src="docs/images/calendar-en.png" width="49%" alt="Training calendar with an annual activity heatmap">
  <img src="docs/images/progress-en.png" width="49%" alt="Exercise history with personal records">
</p>

<details>
<summary>Explore the training planner and AI coach</summary>

Select training days, equipment, experience and a time limit. Review the seven-day draft before saving it. Later adjustments preserve past sessions, rest days and sessions already marked done or skipped.

![Plan preferences and recent training summary](docs/images/plan-en.png)

Separate conversations keep questions about different goals together. Search by title or message, rename a conversation or delete it. Answers stream as they arrive. Plans appear after validation.

![Coach with a question composer and the data available for review](docs/images/ai-en.png)

</details>

<details>
<summary>On your phone and offline</summary>

<img src="docs/images/mobile-en.png" width="290" alt="Mobile progress view in dark mode">

Install from a supported browser over HTTPS or localhost. On a private device, enable offline logging in Settings while signed in. New entries wait in encrypted browser storage until you reopen the app online with the same account. Check that the queue is empty before clearing site data. History, edits, deletion and AI require a connection.

</details>

## Quick start

Use **Node.js 24 or newer**. From the repository root, run:

```sh
node --version
npm start
```

Open <http://127.0.0.1:4173> and select **EN** beside the avatar. The interface starts in Simplified Chinese and remembers your choice. The app uses built-in Node.js modules and serves browser modules directly. There is no install or build step.

1. Try **Progress** and **Training calendar** with demo data.
2. Create a local account with fictional details. It starts empty. Log a workout, refresh and check the calendar.
3. Stop the server with `Ctrl+C`. Local records stay in `data/xunlian.db`, separate from any hosted deployment.

### Optional AI setup

Copy [`.env.example`](.env.example) to `.env` if you have no existing configuration. Set `AI_API_KEY` on the server and check `AI_BASE_URL`, `AI_MODEL`, `AI_PROVIDER_NAME` and `AI_PRIVACY_URL` for your chat completions provider. Restart the server. Without a key, the journal, calendar and progress tools still work.

The provider may charge for requests. Previewing data is free. A successful answer, report, plan or revision uses one credit. Account and site limits control request counts. Costs also depend on model and token usage.

## What the coach sees

FormLoop asks for confirmation before each request. The server rebuilds the preview for the signed-in account and checks it before sending. If the underlying data changes, review the new preview.

| Request | Context included |
| --- | --- |
| Chat | Your question and goal, up to 120 recent entries from 30 days, six latest body measurements and up to eight messages from the current conversation. |
| Weekly report | Seven calendar days of totals and your goal direction. Chat history and raw notes stay out of the report request. |
| Plan or revision | Selected preferences and a seven-day training and recovery summary. Revisions also include eligible dates and schedule status. |

Review free text for personal information. Authorized administrators can inspect records and conversations. Those views are audited. Provider retention depends on your configuration. See [Security and privacy](SECURITY.md).

FormLoop is designed for adults tracking fitness. Verify estimates and sources before acting on an AI suggestion. The coach cannot diagnose an injury or determine the exact time you will recover.

## Architecture

| Layer | Implementation |
| --- | --- |
| Client | [Native HTML, CSS and ES modules](public/), bilingual UI, dark mode, reduced motion and keyboard navigation. |
| Offline | [Service worker](public/sw.js) caches public assets. [Encrypted IndexedDB queue](public/offline.js) keeps pending additions separate from authenticated responses. |
| Shared server | [API](lib/api.mjs), [storage migrations](lib/storage.mjs), [chat threads](lib/threads.mjs) and [plan validation](lib/plans.mjs). |
| Local or VPS | [Node HTTP server](server.mjs) with SQLite. [Encrypted backup tools](scripts/backup.mjs) for server-managed files. |
| Cloudflare | [Worker](worker.mjs) with static assets and one SQLite Durable Object for a small trial. An optional [Pages proxy](pages-entry/) forwards requests to the same Worker. |

The local defaults allow open registration for development. Before hosting, configure HTTPS, email verification, operator details, quotas and recovery procedures. Cloudflare registration is open with email verification. Sign in with an email and password. The separate VPS production template requires invitations. Use your own project names for a new deployment. Existing installations retain legacy `xunlian` identifiers for database, session and offline continuity.

**Deployment guides in Chinese** · [Cloudflare](docs/deployment/cloudflare.md) · [Linux VPS](docs/deployment/vps.md) · [Product requirements](docs/requirements.md)

## Development

```sh
npm run check
npm test
```

Run `npm run dev` for automatic restarts. Integration tests need OpenSSL and local loopback ports. They use temporary databases and simulated email and AI services. [CI](.github/workflows/ci.yml) targets Node.js 24 and 26.

Run `node scripts/package-release.mjs` to assemble a local source archive from an explicit file list. Inspect the archive and commit history before publication.

[Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Release notes](CHANGELOG.md)

## License

FormLoop is available under the [MIT License](LICENSE). The bundled Cormorant Garamond Italic subset retains its [SIL Open Font License](public/fonts/Cormorant-OFL.txt).
