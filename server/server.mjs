
import { createServer } from "node:http";
import { agent, falClient } from "./fal-client.mjs";

// Local frontend URLs + deployed frontend URL from environment variables
const allowedOrigins = [
  "http://127.0.0.1:5500",
  "http://localhost:5500",
  ...(process.env.FRONTEND_ORIGIN || "")
    .split(",")
    .map(origin => origin.trim())
    .filter(Boolean),
];

/* Request and image size limits */
const MAX_BODY_BYTES = 8 * 1024 * 1024;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const IMAGE_DATA_URL =
  /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/;

/* Approved editing models */
const EDIT_MODEL_NOTE =
  "\n\nEdit the attached photo using only one of these approved editing models: " +
  "nano-banana-2/edit, nano-banana/edit, or openai/gpt-image-2/edit. " +
  "Do not try any other model.";

/* Safe request error */
class RequestError extends Error {}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json",
  });

  res.end(JSON.stringify(payload));
}

/* Read request body with size protection */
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

/* Validate and upload image to fal storage */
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

  const extension =
    mimeType === "image/jpeg"
      ? "jpg"
      : mimeType.split("/")[1];

  const file = new File(
    [bytes],
    `upload.${extension}`,
    { type: mimeType }
  );

  return falClient.storage.upload(file);
}

const server = createServer(async (req, res) => {
  console.log("Incoming request:", req.method, req.url);

  const origin = req.headers.origin;

  // CORS configuration
  if (origin && allowedOrigins.includes(origin)) {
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

  // Health check route
  if (req.method === "GET" && req.url === "/api/health") {
    sendJson(res, 200, {
      status: "success",
      message: "WishPix backend is running",
    });

    return;
  }

  // Image generation route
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
        throw new RequestError(
          "Please provide a valid creative prompt"
        );
      }

      let agentInput = prompt.trim();

      // Handle uploaded photo editing
      if (data.image) {
        console.log("Uploading attached image to fal storage...");

        const imageUrl = await uploadImage(data.image);

        console.log("Image uploaded.");

        agentInput = [
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text: `${prompt.trim()}${EDIT_MODEL_NOTE}`,
              },
              {
                type: "input_image",
                image_url: imageUrl,
              },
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
        .filter(
          item =>
            item.type === "fal.artifact" &&
            item.kind === "media" &&
            item.media_type === "image"
        )
        .flatMap(item => item.files || [])
        .filter(
          file =>
            typeof file.url === "string" &&
            file.mime_type?.startsWith("image/")
        )
        .map(file => ({
          url: file.url,
          mime_type: file.mime_type,
        }));

      console.log(
        "Generated images found:",
        generatedImages.length
      );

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
        sendJson(
          res,
          error.message.includes("too large") ? 413 : 400,
          {
            status: "error",
            message: error.message,
          }
        );
      } else {
        sendJson(res, 500, {
          status: "error",
          message: "Unable to process the creative request",
        });
      }
    }

    return;
  }

  // Unknown route
  sendJson(res, 404, {
    status: "error",
    message: "Route not found",
  });
});

// Use hosting provider's port, or 3000 locally
const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {
  console.log(`WishPix backend running on port ${PORT}`);
});
