# WishPix: One-Page Write-up

**Live demo:** https://wishpix-creative-agent-2.onrender.com/
**Code:** https://github.com/THEJESWINI24/Wishpix-Creative-Agent

## User problems I focused on

I imagined a first-time user who wants a good image quickly and does not want to learn prompt writing. I focused on four problems:

1. **"I don't know what to type."** An empty box is intimidating.
2. **"I want to change my own photo, not only make new ones."**
3. **"I lost my earlier work."** Creative work is repeated and revised.
4. **"Something went wrong and I don't know why."** Failures should be clear, not silent.

## Features I chose and why

| Feature | Why |
|---|---|
| Chat thread with a loading card and timer | The agent should feel alive, and the user should see that work is happening |
| Example prompts on the welcome screen | A first-time user gets a result without help |
| Image cards with Open and Download | A result is only useful if the user can keep it |
| Photo upload and editing (PNG, JPG, WebP, up to 5 MB) | Editing their own photo is the most personal use |
| Chat history in a left sidebar | Users can return to past chats and generations |
| Clear errors with a Retry button | Empty prompt, wrong file type, file too large, backend offline, failed generation |

## Time budget and what I cut

I first built the core flow (a prompt goes in and an image comes back), then added upload, history and error handling, and finally deployed. I left out features that need a database or extra work: login, saved skills, audio and 3D.

## Version 1 (shipped)

Chat thread, image generation, photo upload and editing, chat history in the browser, loading card, image cards with Open and Download, and graceful errors.

## Version 2 (next, in priority order)

1. **Pin approved models inside the agent.** Users never see failed model attempts, and no time or credits are wasted.
2. **Model selection.** Users choose between faster and higher-quality results.
3. **History saved on a server.** Chats and images work across devices, and image links no longer expire.
4. **User login.** Each person's work stays private.
5. **Video generation.** Many creative requests need motion.

## What I learned

- **The agent chooses models by itself.** It sometimes tried models my API key could not use. I asked it in the prompt to use only the approved models, but that is a request and not a guarantee, so a proper fix is the first item in Version 2.
- **Hosting details matter.** My deployed app failed only because the key variable had a different name from the one the library reads. Reading the server logs found it quickly.
- **Small scope shipped well.** A working end-to-end flow came first, and polish came after.
- **Limits I know about:** history is stored in the browser, image links can expire, and the free hosting plan sleeps when idle, so the first load can take up to a minute.