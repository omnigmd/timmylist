// AREDL's meta() (util/meta.ts): a page's title, description and link preview
const SITE = "The Timmylist", URL = "https://www.timmylist.org/";
type Page = { title?: string; description?: string; image?: string; imageAlt?: string; fullImage?: boolean; imageWidth?: number; imageHeight?: number };
export const meta = ({ title, description, image, imageAlt, fullImage = false, imageWidth = 1200, imageHeight = 630 }: Page) => [
  { title: title || SITE },
  { name: "description", content: description },
  { property: "og:title", content: title || SITE },
  { property: "twitter:title", content: title || SITE },
  { property: "og:type", content: "website" },
  { property: "og:site_name", content: SITE },
  { property: "og:image", content: image },
  { property: "twitter:image", content: image },
  { property: "og:image:alt", content: imageAlt || "The Timmylist" },
  { property: "og:image:width", content: image ? String(imageWidth) : undefined },
  { property: "og:image:height", content: image ? String(imageHeight) : undefined },
  { property: "twitter:card", content: fullImage ? "summary_large_image" : "summary" },
  { property: "og:description", content: description },
  { property: "twitter:description", content: description },
  { property: "og:url", content: URL },
  { property: "twitter:url", content: URL },
  { property: "theme-color", content: "#3478F6" },
];
