//brings the fal client into our backend
import { createFalClient } from "@fal-ai/client";

// Hosting dashboards often add stray spaces or quote marks around the key. Clean them off.
if (process.env.FAL_KEY) {
  process.env.FAL_KEY = process.env.FAL_KEY.trim().replace(/^["']|["']$/g, "");
}

// One client is shared: "agent" runs the creative agent, "falClient.storage" uploads user photos
export const falClient = createFalClient();
export const agent = falClient.agent;