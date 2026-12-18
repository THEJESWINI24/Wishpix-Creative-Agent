import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname, normalize, sep } from "node:path";
import { createHash, timingSafeEqual } from "node:crypto";
import { agent, falClient } from "./fal-client.mjs";

/* Render (and other hosts) tell the app which port to use through PORT */
const PORT = process.env.PORT || 3000;

/* Login: the username and password are read from environment variables, never written in the code */
const LOGIN_USERNAME = process.env.APP_USERNAME;
const LOGIN_PASSWORD = process.env.APP_PASSWORD;

/* The server also serves the website from the "public" folder, so one link shows the app */
const PUBLIC_DIR = join(import.meta.dirname, "..", "public");
const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

const allowedOrigins = [
  "http://127.0.0.1:5500",
  "http://localhost:5500",
];

/* Limits: a 5 MB photo becomes about 6.7 MB as base64 text, so the request limit is 8 MB */
const MAX_BODY_BYTES = 8 * 1024 * 1024;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_DATA_URL = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/;

/* Sent with every photo edit: the agent should only try the approved editing models */
const EDIT_MODEL_NOTE =
  "\n\nEdit the attached photo using only one of these approved editing models: " +
  "google/nano-banana-2.1/edit or openai/gpt-image-2/edit. " +
  "Do not try any other model.";

/* Sent with every text-only request: the agent should only try the approved image models */
const CREATE_MODEL_NOTE =
  "\n\nCreate the image using only one of these approved models: " +
  "fal-ai/flux/schnell, fal-ai/flux/dev, google/nano-banana-2.1, or openai/gpt-image-2. " +
  "Do not try any other model.";

/* An error whose message is safe to show to the user */
class RequestError extends Error {}

function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(payload));
}

/* Compares two texts safely. Both are hashed first so they always have the same length,
   and timingSafeEqual compares them in constant time (a normal === can leak hints) */
function safeEqual(a, b) {
  const hashA = createHash("sha256").update(a).digest();
  const hashB = createHash("sha256").update(b).digest();
  return timingSafeEqual(hashA, hashB);
}

/* Checks the username and password that the browser sends in the "Authorization" header */
function isAuthorized(req) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Basic ")) return false;

  // The browser sends "username:password" encoded as base64
  const decoded = Buffer.from(header.slice(6), "base64").toString("utf8");
  const colon = decoded.indexOf(":");
  if (colon === -1) return false;

  const username = decoded.slice(0, colon);
  const password = decoded.slice(colon + 1);

  const usernameOk = safeEqual(username, LOGIN_USERNAME);
  const passwordOk = safeEqual(password, LOGIN_PASSWORD);
  return usernameOk && passwordOk;
}

/* Sends a file from the "public" folder. Returns false if there is no such file. */
async function serveStatic(req, res) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  } catch {
    return false;
  }

  const relativePath = pathname === "/" ? "index.html" : pathname.slice(1);
  const filePath = normalize(join(PUBLIC_DIR, relativePath));

  // Never serve anything outside the "public" folder
  if (!filePath.startsWith(PUBLIC_DIR + sep)) return false;

  try {
    const content = await readFile(filePath);
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[extname(filePath).toLowerCase()] || "application/octet-stream",
    });
    res.end(content);
    return true;
  } catch {
    return false;
  }
}

/* Reads the request body and stops if it gets too big */
async function readBody(req) {
  const chunks = [];
  let total = 0;

  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_BODY_BYTES) {
      throw new RequestError("Request body is too large");
    }
    chunks.push(chunk);
  }

  return Buffer.concat(chunks).toString("utf8");
}

/* Checks the photo, uploads it to fal storage, and returns its URL */
async function uploadImage(image) {
  if (!image || typeof image.data !== "string") {
    throw new RequestError("The attached image is not valid");
  }

  const match = IMAGE_DATA_URL.exec(image.data);
  if (!match) {
    throw new RequestError("Please attach a PNG, JPG or WebP image");
  }

  const mimeType = match[1];
  const bytes = Buffer.from(match[2], "base64");

  if (bytes.length > MAX_IMAGE_BYTES) {
    throw new RequestError("The image is too large (maximum 5 MB)");
  }

  const extension = mimeType === "image/jpeg" ? "jpg" : mimeType.split("/")[1];
  const file = new File([bytes], `upload.${extension}`, { type: mimeType });

  return falClient.storage.upload(file);
}

const server = createServer(async (req, res) => {
  console.log("Incoming request:", req.method, req.url);

  const origin = req.headers.origin;

  if (allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader(
      "Access-Control-Allow-Methods",
      "GET, POST, OPTIONS"
    );
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type"
    );
  }

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  /* The health check only says "running" and uses no credits, so it stays open */
  const isHealthCheck = req.method === "GET" && req.url === "/api/health";

  /* LOGIN CHECK: runs before the page and before /api/generate.
     Without the right username and password, nothing below this point can be reached */
  if (!isHealthCheck) {
    // If the variables are missing on the server, stay locked instead of open
    if (!LOGIN_USERNAME || !LOGIN_PASSWORD) {
      sendJson(res, 503, {
        status: "error",
        message: "Login is not set up on the server",
      });
      return;
    }

    if (!isAuthorized(req)) {
      // The WWW-Authenticate header makes the browser show the login popup
      res.writeHead(401, {
        "Content-Type": "application/json",
        "WWW-Authenticate": 'Basic realm="Wishpix", charset="UTF-8"',
      });
      res.end(JSON.stringify({ status: "error", message: "Login required" }));
      return;
    }
  }

  if (isHealthCheck) {
    sendJson(res, 200, {
      status: "success",
      message: "WishPix backend is running",
    });
    return;
  }

  if (req.method === "POST" && req.url === "/api/generate") {
    try {
      const body = await readBody(req);

      let data;
      try {
        data = JSON.parse(body);
      } catch {
        throw new RequestError("Invalid request");
      }

      const prompt = data.prompt;

      if (typeof prompt !== "string" || !prompt.trim()) {
        throw new RequestError("Please provide a valid creative prompt");
      }

      // Plain text request by default; with a photo, send text + image URL together
      let agentInput = `${prompt.trim()}${CREATE_MODEL_NOTE}`;

      if (data.image) {
        console.log("Uploading attached image to fal storage...");
        const imageUrl = await uploadImage(data.image);
        console.log("Image uploaded.");

        agentInput = [
          {
            role: "user",
            content: [
              { type: "input_text", text: `${prompt.trim()}${EDIT_MODEL_NOTE}` },
              { type: "input_image", image_url: imageUrl },
            ],
          },
        ];
      }

      console.log("Sending prompt to fal Agent...");

      const response = await agent.run({
        input: agentInput,
      });

      console.log("Agent response received.");
      console.log("Agent status:", response.status);

      const outputItems = Array.isArray(response.output)
        ? response.output
        : [];

      // Extract assistant text
      const outputText = outputItems
        .filter(item => item.type === "message")
        .flatMap(item => item.content || [])
        .filter(item => item.type === "output_text")
        .map(item => item.text)
        .join("\n");

      // Extract generated image URLs
      const generatedImages = outputItems
        .filter(item =>
          item.type === "fal.artifact" &&
          item.kind === "media" &&
          item.media_type === "image"
        )
        .flatMap(item => item.files || [])
        .filter(file =>
          typeof file.url === "string" &&
          file.mime_type?.startsWith("image/")
        )
        .map(file => ({
          url: file.url,
          mime_type: file.mime_type,
        }));

      console.log("Generated images found:", generatedImages.length);

      sendJson(res, 200, {
        status: response.status,
        output_text: outputText,
        generated_images: generatedImages,
        pending_inputs: response.pending_inputs || [],
        error: response.error || null,
      });

    } catch (error) {
      console.error("Generation error:", error.message);

      if (error instanceof RequestError) {
        sendJson(res, error.message.includes("too large") ? 413 : 400, {
          status: "error",
          message: error.message,
        });
      } else {
        // Show the real reason (never the key) so problems can be fixed quickly
        const detail = String(error.message || "").slice(0, 300);
        sendJson(res, 500, {
          status: "error",
          message: `Unable to process the creative request${detail ? `: ${detail}` : ""}`,
        });
      }
    }

    return;
  }

  if (req.method === "GET" && (await serveStatic(req, res))) {
    return;
  }

  sendJson(res, 404, {
    status: "error",
    message: "Route not found",
  });
});

server.listen(PORT, () => {
  console.log(`WishPix backend running on port ${PORT}`);
  console.log("FAL_KEY is set:", Boolean(process.env.FAL_KEY));
  // Booleans only, never the values themselves
  console.log("Login is set (APP_USERNAME and APP_PASSWORD):", Boolean(LOGIN_USERNAME && LOGIN_PASSWORD));
  // Names only, never values: shows if the variable was saved under a slightly different name
  console.log(
    "Variable names that contain FAL:",
    JSON.stringify(Object.keys(process.env).filter((n) => n.toUpperCase().includes("FAL")))
  );
});