//brings the fal client into our backend
//brings the fal client into our backend
import { createFalClient } from "@fal-ai/client";

// One client is shared: "agent" runs the creative agent, "falClient.storage" uploads user photos
export const falClient = createFalClient();
export const agent = falClient.agent;