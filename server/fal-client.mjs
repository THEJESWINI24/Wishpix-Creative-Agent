//brings the fal client into our backend
import { createFalClient } from "@fal-ai/client";

// If the variable was saved with a small typo (a space after the name, small letters),
// find it anyway and copy it to FAL_KEY
if (!process.env.FAL_KEY) {
  const foundName = Object.keys(process.env).find(
    (name) => name.trim().toUpperCase() === "FAL_KEY"
  );
  if (foundName) process.env.FAL_KEY = process.env[foundName];
}

// Hosting dashboards often add stray spaces or quote marks around the key. Clean them off.
if (process.env.FAL_KEY) {
  process.env.FAL_KEY = process.env.FAL_KEY.trim().replace(/^["']|["']$/g, "");
}

// One client is shared: "agent" runs the creative agent, "falClient.storage" uploads user photos
export const falClient = createFalClient();
export const agent = falClient.agent;