# WikiPulse

WikiPulse shows Wikimedia edits, rolling activity, and optional OpenAI analysis in a React dashboard.

## Local setup

Use Python 3.10+ and Node.js 22.12+. Run the commands from this directory. On Windows PowerShell:

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
npm.cmd install
```

Start the backend with the bundled recording:

```powershell
Copy-Item .env.example .env
.venv\Scripts\python.exe -m uvicorn starter.stream_client:app --port 8000
```

Copy the template once to create your local `.env`. The backend loads it at startup. Replay runs with the API key blank and uses the bundled recording. If you previously set a WikiPulse variable in PowerShell, that session value takes precedence over the file.

In a second terminal, run `npm.cmd run dev` and open the URL it prints. For a single-server build, run `npm.cmd run build`, then restart the backend and open `http://127.0.0.1:8000`.

To use the live Wikimedia stream, set `WIKIPULSE_MODE` to `live`, set `WIKIPULSE_USER_AGENT` to identify the app and include your contact email or project URL, and restart the backend. See the [Wikimedia User-Agent policy](https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_User-Agent_Policy). If Wikimedia restricts the connection, the dashboard shows the upstream status and retries after five minutes. To replay a different JSONL recording, set `WIKIPULSE_REPLAY_FILE`.

## OpenAI

To enable OpenAI, put your key in `WIKIPULSE_AI_KEY` in your local `.env` and restart the backend. If the example model is unavailable to your key, set `WIKIPULSE_AI_MODEL` to an available Chat Completions model that supports JSON mode. Git ignores the local `.env`. With AI enabled, replay also sends data to OpenAI.

The backend sends one request about every 30 seconds while the five-minute window has activity. The pulse summarizes the all-wiki top-page rankings for that window in one or two sentences. For vandalism screening, the request includes at most 12 recent, previously unanalyzed non-bot edits with their titles, short comments, wiki identifiers, event IDs, and byte deltas. Flags are provisional because the model evaluates metadata and comments without seeing revision diffs.

## Behavior and trade-offs

- Counts include edits and page creations. The server uses event timestamps for the trailing 60-second and five-minute windows and keys pages by wiki and title.
- Malformed rows are skipped. Millisecond timestamps are normalized, and missing timestamps use the event metadata when available. Duplicate event identities count once in the active window.
- Replay shifts the recorded timeline to startup time and plays once at the recorded pace. Rolling windows expire normally after it ends.
- The wiki filter scopes the counts, ranking, and feed. The AI pulse stays global. Top-page titles with a Wikimedia article URL open in a new tab. The server sends a snapshot per client every second so idle windows can expire.
- The app keeps state in memory and is intended to run with one worker. Reconnecting to Wikimedia resumes from the current stream, so events during the outage may be missed.

With more time, add durable stream checkpoints, test connection recovery under load, and evaluate vandalism flags against labeled revisions before adding revision diffs to the prompt.

## Checks

```powershell
.venv\Scripts\python.exe -m unittest discover -s tests -v
npm.cmd run build
```

### End-to-end UI test

The UI test uses Playwright with TypeScript so it can share the frontend's Node.js setup. It opens the production build in Chromium and verifies that offline replay reaches the dashboard and that selecting a wiki filters both the feed and top-page links. The test starts its own backend and disables OpenAI.

From the project directory in PowerShell, add your virtual environment's Python to the current terminal's PATH and run:

```powershell
$env:Path = "$(Resolve-Path .venv\Scripts);$env:Path"
npx.cmd playwright install chromium
npm.cmd run test:e2e
```
