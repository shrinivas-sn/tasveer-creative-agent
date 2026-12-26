// One tap, one photo, one result. These remove the blank prompt box, which is
// where a first-time user gets stuck.

export type Recipe = {
  id: string;
  title: string;
  hint: string;
  icon: string;
  needsPhoto: boolean;
  prompt: string;
};

export const recipes: Recipe[] = [
  {
    id: "product",
    title: "Product studio shot",
    hint: "Add a product photo",
    icon: "🧴",
    needsPhoto: true,
    prompt:
      "Turn this product photo into a clean studio shot for an online shop: plain light background, soft shadow, sharp detail. Keep the product, its label and its colours exactly as they are.",
  },
  {
    id: "portrait",
    title: "Profile photo",
    hint: "Add a photo of yourself",
    icon: "🙂",
    needsPhoto: true,
    prompt:
      "Make a professional profile photo from this picture: tidy neutral background and even, natural light. Keep the face, age, skin tone and hair exactly as they are.",
  },
  {
    id: "pet",
    title: "Pet portrait",
    hint: "Add a pet photo",
    icon: "🐶",
    needsPhoto: true,
    prompt:
      "Turn this pet photo into a warm painted portrait in a simple frame. Keep the pet's markings and expression, so the owner recognises it at once.",
  },
  {
    id: "motion",
    title: "Bring a photo to life",
    hint: "Photo to a 5-second video",
    icon: "🎬",
    needsPhoto: true,
    prompt:
      "Turn this photo into a 5-second video with a slow camera push-in and small natural movement. Keep the subject looking the same.",
  },
  {
    id: "poster",
    title: "Festival offer poster",
    hint: "No photo needed",
    icon: "🪔",
    needsPhoto: false,
    prompt:
      "Design a festival sale poster for my small shop. Ask me for the shop name, the offer and the festival before you make it.",
  },
];
