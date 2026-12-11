const imageUpload = document.getElementById("imageUpload");
const promptInput = document.getElementById("prompt");
const chatArea = document.getElementById("chatArea");
const generateBtn = document.getElementById("generateBtn");
const attachmentPreview = document.getElementById("attachmentPreview");
const welcomeState = document.getElementById("welcomeState");
const statusBadge = document.getElementById("statusBadge");
const inputHint = document.getElementById("inputHint");
const newChatBtn = document.getElementById("newChatBtn");

/* NEW: sidebar elements */
const sidebar = document.getElementById("sidebar");
const sidebarBackdrop = document.getElementById("sidebarBackdrop");
const menuBtn = document.getElementById("menuBtn");
const historyList = document.getElementById("historyList");

/* CHANGED: Live Server (port 5500) calls the local backend; the deployed site and
   localhost:3000 call the same address they were opened from */
const API_URL =
    window.location.port === "5500"
        ? "http://127.0.0.1:3000/api/generate"
        : "/api/generate";

const DEFAULT_HINT = "WishPix AI Creative Agent · Press Enter to send";

/* NEW: history settings */
const STORAGE_KEY = "wishpix_chats_v1";
const MAX_CHATS = 30;

let selectedImage = null;
let selectedPreviewUrl = null;
let imageCounter = 0;

/* NEW: upload settings (the server checks these again) */
const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

/* NEW: turns the chosen photo into text the server can receive */
function fileToPayload(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
            resolve({ name: file.name, type: file.type, data: reader.result });
        reader.onerror = () => reject(new Error("Could not read the selected image."));
        reader.readAsDataURL(file);
    });
}

/* NEW: history state */
let chats = loadChats();
let currentChatId = null; // null = a brand-new chat that has no messages yet

/* ---------- NEW: chat history (saved in the browser with localStorage) ---------- */

function loadChats() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
        return Array.isArray(saved) ? saved : [];
    } catch {
        return [];
    }
}

function persistChats() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
    } catch (error) {
        console.error("Could not save chat history:", error);
    }
}

/* Creates the chat on the first message and returns its id */
function ensureChat(firstPrompt) {
    if (!currentChatId) {
        const chat = {
            id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            title: firstPrompt.length > 40 ? firstPrompt.slice(0, 40) + "…" : firstPrompt,
            updatedAt: Date.now(),
            messages: []
        };
        chats.unshift(chat);
        chats = chats.slice(0, MAX_CHATS);
        currentChatId = chat.id;
    }
    return currentChatId;
}

/* Saves one message into a chat. Images store only their URL, never the file. */
function saveMessage(chatId, message) {
    const chat = chats.find((c) => c.id === chatId);
    if (!chat) return; // chat was deleted while the image was being created
    chat.messages.push(message);
    chat.updatedAt = Date.now();
    persistChats();
    renderHistory();
}

function renderHistory() {
    historyList.innerHTML = "";

    if (!chats.length) {
        const empty = document.createElement("p");
        empty.className = "history-empty";
        empty.textContent = "No chats yet";
        historyList.appendChild(empty);
        return;
    }

    [...chats]
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .forEach((chat) => {
            const item = document.createElement("div");
            item.className = "history-item" + (chat.id === currentChatId ? " active" : "");

            const selectBtn = document.createElement("button");
            selectBtn.type = "button";
            selectBtn.className = "history-select";
            selectBtn.textContent = chat.title;
            selectBtn.title = chat.title;
            selectBtn.addEventListener("click", () => openChat(chat.id));

            const deleteBtn = document.createElement("button");
            deleteBtn.type = "button";
            deleteBtn.className = "history-delete";
            deleteBtn.textContent = "×";
            deleteBtn.setAttribute("aria-label", "Delete chat");
            deleteBtn.addEventListener("click", () => deleteChat(chat.id));

            item.append(selectBtn, deleteBtn);
            historyList.appendChild(item);
        });
}

/* Reopen a saved chat by replaying its messages on the screen */
function openChat(id) {
    const chat = chats.find((c) => c.id === id);
    if (!chat) return;

    currentChatId = id;
    imageCounter = 0;
    chatArea.innerHTML = "";
    welcomeState.hidden = true;

    chat.messages.forEach((m) => {
        if (m.role === "user") addUserMessage(m.text);
        else if (m.role === "assistant") addAssistantMessage(m.text);
        else if (m.role === "image") addGeneratedImage({ url: m.url });
    });

    renderHistory();
    closeSidebar();
    promptInput.focus();
}

function deleteChat(id) {
    if (!confirm("Delete this chat?")) return;
    chats = chats.filter((c) => c.id !== id);
    persistChats();
    if (currentChatId === id) {
        startNewChat();
    } else {
        renderHistory();
    }
}

/* Sidebar open/close on phones */
function openSidebar() {
    sidebar.classList.add("open");
    sidebarBackdrop.classList.add("show");
}

function closeSidebar() {
    sidebar.classList.remove("open");
    sidebarBackdrop.classList.remove("show");
}

menuBtn.addEventListener("click", openSidebar);
sidebarBackdrop.addEventListener("click", closeSidebar);

/* ---------- Existing code (unchanged unless marked NEW / CHANGED) ---------- */

/* Check backend status on page load */
async function checkBackendHealth() {
    const healthUrl = API_URL.replace("/api/generate", "/api/health");
    const statusText = statusBadge.querySelector(".status-text");

    try {
        const res = await fetch(healthUrl);
        const data = await res.json();
        const online = res.ok && data.status === "success";
        statusBadge.classList.add(online ? "online" : "offline");
        statusText.textContent = online ? "Ready" : "Offline";
    } catch {
        statusBadge.classList.add("offline");
        statusText.textContent = "Offline";
    }
}

checkBackendHealth();

function showHint(message) {
    inputHint.textContent = message;
    setTimeout(() => {
        inputHint.textContent = DEFAULT_HINT;
    }, 3500);
}

function resizePrompt() {
    promptInput.style.height = "auto";
    promptInput.style.height = `${Math.min(promptInput.scrollHeight, 140)}px`;
}

promptInput.addEventListener("input", resizePrompt);

promptInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        generateBtn.click();
    }
});

/* Suggestion cards fill the prompt box */
document.querySelectorAll(".suggestion-card").forEach((card) => {
    card.addEventListener("click", () => {
        promptInput.value = card.dataset.prompt || "";
        resizePrompt();
        promptInput.focus();
    });
});

/* CHANGED: New Chat now starts a fresh, empty chat (old chats stay in history) */
function startNewChat() {
    currentChatId = null;
    imageCounter = 0;
    chatArea.innerHTML = "";
    welcomeState.hidden = false;
    chatArea.appendChild(welcomeState);
    clearAttachment();
    promptInput.value = "";
    resizePrompt();
    renderHistory();
    closeSidebar();
    promptInput.focus();
}

newChatBtn.addEventListener("click", startNewChat);

/* Image attachment preview */
function clearAttachment() {
    if (selectedPreviewUrl) {
        URL.revokeObjectURL(selectedPreviewUrl);
        selectedPreviewUrl = null;
    }
    selectedImage = null;
    imageUpload.value = "";
    attachmentPreview.innerHTML = "";
}

imageUpload.addEventListener("change", () => {
    const file = imageUpload.files[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
        showHint("Please select a valid image file.");
        imageUpload.value = "";
        return;
    }

    clearAttachment();
    selectedImage = file;
    selectedPreviewUrl = URL.createObjectURL(file);

    const item = document.createElement("div");
    item.className = "attachment-item";

    const thumb = document.createElement("img");
    thumb.src = selectedPreviewUrl;
    thumb.alt = file.name;
    thumb.className = "attachment-thumb";

    const name = document.createElement("span");
    name.textContent = file.name;

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "remove-attachment";
    removeBtn.textContent = "×";
    removeBtn.setAttribute("aria-label", "Remove attachment");
    removeBtn.addEventListener("click", clearAttachment);

    item.append(thumb, name, removeBtn);
    attachmentPreview.appendChild(item);
});

/* Render user message bubble */
function addUserMessage(text) {
    welcomeState.hidden = true;

    const row = document.createElement("div");
    row.className = "message-row user";

    const bubble = document.createElement("div");
    bubble.className = "user-bubble";
    bubble.textContent = text;

    row.appendChild(bubble);
    chatArea.appendChild(row);
    chatArea.scrollTop = chatArea.scrollHeight;
}

/* Render assistant message */
function addAssistantMessage(text, { isError = false, retryPrompt = "" } = {}) {
    const row = document.createElement("div");
    row.className = "message-row assistant";

    const avatar = document.createElement("div");
    avatar.className = "assistant-avatar";
    avatar.textContent = "✦";

    const content = document.createElement("div");
    content.className = "assistant-content";

    if (text) {
        text.split(/\n{2,}/).forEach((chunk) => {
            const p = document.createElement("p");
            if (isError) p.className = "error-text";
            p.textContent = chunk;
            content.appendChild(p);
        });
    }

    if (retryPrompt) {
        const retryBtn = document.createElement("button");
        retryBtn.type = "button";
        retryBtn.className = "retry-btn";
        retryBtn.textContent = "Retry";
        retryBtn.addEventListener("click", () => {
            promptInput.value = retryPrompt;
            resizePrompt();
            promptInput.focus();
        });
        content.appendChild(retryBtn);
    }

    row.append(avatar, content);
    chatArea.appendChild(row);
    chatArea.scrollTop = chatArea.scrollHeight;
    return content;
}

/* Download generated image directly (with new-tab fallback) */
async function downloadImageFile(url, filename, button) {
    const originalText = button.textContent;
    button.disabled = true;
    button.textContent = "Saving...";

    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error("Download failed");

        const blob = await response.blob();
        const rawExt = (blob.type.split("/")[1] || "png").split("+")[0];
        const ext = rawExt === "jpeg" ? "jpg" : rawExt;
        const blobUrl = URL.createObjectURL(blob);

        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = `${filename}.${ext}`;
        document.body.appendChild(link);
        link.click();
        link.remove();

        setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
        button.textContent = "Saved ✓";
        setTimeout(() => {
            button.textContent = originalText;
        }, 1800);
    } catch {
        window.open(url, "_blank", "noopener,noreferrer");
        button.textContent = originalText;
    } finally {
        button.disabled = false;
    }
}

/* Render generated image inside assistant response */
function addGeneratedImage(image) {
    imageCounter += 1;
    const imageNumber = imageCounter; // CHANGED: each card remembers its own number
    const content = addAssistantMessage("");

    const card = document.createElement("div");
    card.className = "image-card";

    const img = document.createElement("img");
    img.src = image.url;
    img.alt = "AI-generated image";
    img.className = "generated-image";

    img.addEventListener("error", () => {
        card.textContent = "The generated image could not be loaded.";
        card.style.padding = "14px";
    });

    const actions = document.createElement("div");
    actions.className = "image-actions";

    const label = document.createElement("span");
    label.textContent = `Image #${imageNumber}`;

    const btnGroup = document.createElement("div");
    btnGroup.className = "image-btn-group";

    const openLink = document.createElement("a");
    openLink.className = "download-btn";
    openLink.href = image.url;
    openLink.target = "_blank";
    openLink.rel = "noopener noreferrer";
    openLink.textContent = "Open";

    const downloadBtn = document.createElement("button");
    downloadBtn.type = "button";
    downloadBtn.className = "download-btn";
    downloadBtn.textContent = "Download";
    downloadBtn.addEventListener("click", () => {
        downloadImageFile(image.url, `wishpix-image-${imageNumber}`, downloadBtn);
    });

    btnGroup.append(openLink, downloadBtn);
    actions.append(label, btnGroup);
    card.append(img, actions);
    content.appendChild(card);
    chatArea.scrollTop = chatArea.scrollHeight;
}

/* Gemini-style shimmer loader */
function createLoadingMessage() {
    const content = addAssistantMessage("");
    const row = content.parentElement;

    const wrap = document.createElement("div");
    wrap.className = "loading-wrap";

    const label = document.createElement("span");
    label.className = "loading-label";
    label.textContent = "Creating... 0.0s";

    const bar1 = document.createElement("div");
    bar1.className = "shimmer-bar";

    const bar2 = document.createElement("div");
    bar2.className = "shimmer-bar short";

    wrap.append(label, bar1, bar2);
    content.appendChild(wrap);

    const started = performance.now();
    const timer = setInterval(() => {
        const secs = ((performance.now() - started) / 1000).toFixed(1);
        label.textContent = `Creating... ${secs}s`;
    }, 100);

    return {
        remove() {
            clearInterval(timer);
            row.remove();
        }
    };
}

/* Send prompt */
generateBtn.addEventListener("click", async () => {
    const prompt = promptInput.value.trim();

    if (!prompt) {
        showHint("Enter a prompt first.");
        promptInput.focus();
        return;
    }

    /* CHANGED: check the attached photo instead of blocking it */
    if (selectedImage) {
        if (!ALLOWED_IMAGE_TYPES.includes(selectedImage.type)) {
            showHint("Please attach a PNG, JPG or WebP image.");
            return;
        }
        if (selectedImage.size > MAX_IMAGE_BYTES) {
            showHint("That image is too large. Please use one under 5 MB.");
            return;
        }
    }

    /* NEW: create/find the chat and remember its id for this request */
    const chatId = ensureChat(prompt);
    const isActive = () => currentChatId === chatId; // false if the user switched chats meanwhile

    /* NEW: show + save one assistant text message */
    const reply = (text) => {
        saveMessage(chatId, { role: "assistant", text });
        if (isActive()) addAssistantMessage(text);
    };

    addUserMessage(prompt);
    saveMessage(chatId, { role: "user", text: prompt });
    promptInput.value = "";
    resizePrompt();
    generateBtn.disabled = true;

    /* NEW: keep the photo for this request, then clear the preview */
    const imageToSend = selectedImage;
    clearAttachment();

    const loading = createLoadingMessage();

    try {
        /* NEW: read the photo (if any) and send it with the prompt */
        const imagePayload = imageToSend ? await fileToPayload(imageToSend) : null;

        const response = await fetch(API_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ prompt, image: imagePayload })
        });

        const responseText = await response.text();
        let data;

        try {
            data = JSON.parse(responseText);
        } catch {
            throw new Error(`Invalid backend response (HTTP ${response.status}).`);
        }

        if (!response.ok) {
            throw new Error(data.message || "Unable to generate your creation.");
        }

        if (data.error && !data.output_text && !data.generated_images?.length) {
            throw new Error(
                typeof data.error === "string"
                    ? data.error
                    : data.error.message || "The agent returned an error."
            );
        }

        loading.remove();

        /* CHANGED: show the agent's text only when no image came back */
        if (data.output_text && !data.generated_images?.length) {
            reply(data.output_text);
        }

        if (Array.isArray(data.generated_images)) {
            data.generated_images.forEach((image) => {
                saveMessage(chatId, { role: "image", url: image.url });
                if (isActive()) addGeneratedImage(image);
            });
        }

        if (!data.output_text && !data.generated_images?.length && data.pending_inputs?.length) {
            reply("The AI needs a bit more information before continuing.");
        } else if (!data.output_text && !data.generated_images?.length) {
            reply(`Finished with status: ${data.status || "unknown"}. No image or text output was returned.`);
        }
    } catch (error) {
        loading.remove();
        const msg =
            error.message === "Failed to fetch"
                ? "Could not connect to backend (http://127.0.0.1:3000). Make sure 'node server/server.mjs' is running."
                : error.message || "Something went wrong.";

        /* Errors are shown but not saved to history */
        if (isActive()) addAssistantMessage(msg, { isError: true, retryPrompt: prompt });
        console.error("Generation error:", error);
    } finally {
        generateBtn.disabled = false;
    }
});

/* NEW: draw the history list when the page loads */
renderHistory();