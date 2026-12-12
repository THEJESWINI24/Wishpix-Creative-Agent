# WishPix — AI Creative Agent

WishPix is a chat web app where you describe the image you want, and an agent built on the **fal Agent SDK** creates it. You can also attach your own photo and ask the agent to edit it.

Built for the GoStudio.ai Product Engineering Intern assignment.

**Live demo:** https://wishpix-creative-agent-2.onrender.com/
No login is needed.

> The live demo runs on Render's free plan, which sleeps when idle. **The first load can take up to a minute.** Please wait and refresh once if it looks blank.

**Code:** https://github.com/THEJESWINI24/Wishpix-Creative-Agent

---

## Version 1 (what works now)

- Chat thread: you type a request, see the agent working, and get an image back
- Image generation from a text prompt
- **Photo upload and editing** (PNG, JPG or WebP, up to 5 MB)
- **Chat history** with a left sidebar: reopen or delete past chats (saved in your browser)
- Loading card with a live timer while the agent works
- Image cards with **Open** and **Download** buttons
- Example prompts on the welcome screen for first-time users
- Clear error messages: empty prompt, wrong file type, file over 5 MB, backend not running, failed generation (with a Retry button)
- Backend status badge (Ready / Offline)

## Version 2 (what I would build next, in priority order)

1. **Pin approved models inside the agent**: users never see failed model attempts or extra waiting, and credits are not wasted.
2. **Model selection**: lets users choose between faster and higher-quality results.
3. **History saved on the server**: chats and images survive across devices and browsers, and image links no longer expire.
4. **User login**: keeps each person's chats and creations private.
5. **Video generation**: many creative requests need motion, not only still images.

---

## Tech stack

- Frontend: HTML, CSS and plain JavaScript (no framework)
- Backend: Node.js (`server/server.mjs`), no web framework
- AI: `@fal-ai/client` (fal Agent SDK, alpha)

## Project structure

```
Wishpix-Creative-Agent/
├── public/
│   ├── index.html
│   ├── styles/style.css
│   └── scripts/script.js
├── server/
│   ├── server.mjs        # API: /api/health and /api/generate
│   └── fal-client.mjs    # creates the fal client
├── .env.example
└── package.json
```

## Setup

You need **Node.js 22.22 or later** and a **fal API key** with the Agent permission.

1. Clone the repository and open the folder:
   ```bash
   git clone <your-repository-url>
   cd Wishpix-Creative-Agent
   ```
2. Install the dependencies:
   ```bash
   npm install
   ```
3. Create a file named `.env` in the project folder (copy `.env.example`) and add your key:
   ```
   FAL_KEY=your_fal_api_key_here
   ```
   The key stays on the server. It is never sent to the browser.

## Environment variables

| Name | Required | Purpose |
|---|---|---|
| `FAL_KEY` | Yes | Your fal API key (with the Agent permission) |

## How to run

1. Start the backend (keep this terminal open):
   ```bash
   node --env-file=.env server/server.mjs
   ```
   You should see: `WishPix backend running on http://localhost:3000`
2. Open **http://localhost:3000** in your browser. The backend also serves the website, so nothing else is needed.
   (You can also open `public/index.html` with Live Server at `http://127.0.0.1:5500`; it then talks to the backend on port 3000.)
3. The badge in the top right should say **Ready**. Type a prompt and send it.

To try editing, click the picture icon, attach a photo, describe the change, and send.

## Deploying on Render

1. Create a **Web Service** from this GitHub repository.
2. Build command: `npm install`
3. Start command: `node server/server.mjs`
4. In the **Environment** tab, add the variable `FAL_KEY` (exact name) with your fal API key.
5. Deploy. The same service serves both the website and the API.

## How it works

1. The browser sends your prompt (and the photo, if any) to `POST /api/generate`.
2. For a photo, the server checks the type and size, uploads it to fal storage, and gets a URL.
3. The server calls `agent.run` with your text (and the image URL).
4. The server returns the agent's text and the generated image URLs, and the browser shows them as cards.

## Known limits

- The agent may try image models that this API key cannot use before it falls back to an approved one. The server asks it to use only the approved models, but this is a request, not a guarantee.
- Chat history is stored in the browser (`localStorage`). It does not sync across devices, and fal image links can expire, so very old images may not load.
- Photos are limited to PNG, JPG or WebP files up to 5 MB.
- The fal Agent SDK is in alpha, so its behaviour may change.