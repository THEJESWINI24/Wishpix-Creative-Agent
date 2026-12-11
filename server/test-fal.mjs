
import { fal } from "@fal-ai/client";

const result = await fal.subscribe("fal-ai/flux/schnell", {
  input: {
    prompt: "A small white cat sitting under a cherry blossom tree",
    image_size: "square",
  },
  logs: true,
});

console.log("Generation successful!");
console.log("Image URL:", result.data.images[0].url);
