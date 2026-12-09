# RepairAI Copilot

RepairAI provides repair checklists, camera-based device identification, AI photo observations, repair chat, and printable checklist reports. Signed-in repairs and camera identifications are stored in MongoDB. Guests can use checklists and print a report during the current visit.

After identifying a device, select the symptom and start its checklist from the scan result. The catalog covers 141 device categories, including phones, computer accessories, audio gear, smart-home devices, and household appliances. Exact model matches can also offer dedicated guides. Unrecognized devices get a basic checklist.

## Local development

Install Node.js 24 and MongoDB. Set the following values in the root `.env` using [.env.example](.env.example) as a reference. Process environment values take priority, followed by the root `.env` and then `backend/.env`.

| Variable | Value |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string. For local MongoDB, use `mongodb://127.0.0.1:27017/repair_ai`. |
| `JWT_SECRET` | Random secret of at least 32 bytes. Generate one with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`. |
| `GEMINI_API_KEY` | Server-side key for device identification, photo observations, and chat. Checklists and reports work without it. |
| `GEMINI_MODEL` | Optional. Defaults to [Gemini 3.5 Flash-Lite](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite). |

```sh
npm ci
npm run install:all
npm run dev
```

Open **http://localhost:3000**. The API listens on port 5000 by default. Start production builds with `npm run build`, then run each app with `npm run start --prefix backend` and `npm run start --prefix frontend` in separate terminals. For local HTTP testing with the backend in production mode, set `ALLOW_INSECURE_HTTP=true` on the backend only.

## Deploy

Set `MONGODB_URI` to a MongoDB instance reachable from the API container. Use production credentials in your host environment or a deployment-managed secret store. From the repository root run:

```sh
docker compose up --build -d
```

Point your HTTPS reverse proxy at `127.0.0.1:3000` and preserve the public `Host` header. The browser uses the frontend’s origin for API calls. The API is private to the Compose network, and its `/health` endpoint reports MongoDB readiness. Keep `ALLOW_INSECURE_HTTP` disabled for public deployments. Camera and microphone access require HTTPS outside localhost.

For separately hosted Node services, build from the repository root so the frontend can read the shared guide catalog. Set `NODE_ENV=production` for the API and `REPAIR_API_URL` on the frontend to the private backend origin. Use MongoDB backups and set a Gemini project quota appropriate for the deployment.

## Verify

Run `npm run check` for frontend lint and both production builds. With both services running against a disposable MongoDB database, run `npm run smoke` to exercise account signup, session ownership, step sequencing, safety acknowledgment, retry behavior, and dashboard persistence through the frontend. Override `SMOKE_ORIGIN` for a different port.

Camera snapshots are sent to Gemini only when the user chooses **Identify device** or **Check photo**. Raw frames are not stored by the app. Photo observations are advisory and never mark steps complete. Voice commands depend on browser support. Historical simulated diagnostics are excluded from the camera identification history.
