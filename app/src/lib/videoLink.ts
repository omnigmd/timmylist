// The video sites a completion can be on, and the one form their links are saved in: AREDL's list
// (see "Video Platforms" on the guidelines page). Anything else gives null.
const id = (v: string | null | undefined) => (v && /^[\w-]+$/.test(v) ? v : null);
const after = (path: string[], ...words: string[]) => { const i = path.findIndex((p) => words.includes(p)); return i < 0 ? null : id(path[i + 1]); };

export function videoLink(raw: string): string | null {
  let url: URL;
  try { url = new URL(raw.trim()); } catch { return null; }
  const path = url.pathname.split("/").filter(Boolean);
  const link = (start: string, v: string | null, end = "") => (v ? start + v + end : null);
  switch (url.hostname.replace(/^www\./, "")) {
    case "youtu.be": case "youtube.com": case "m.youtube.com": {
      const at = url.searchParams.get("t");
      return link("https://www.youtube.com/watch?v=", url.hostname.endsWith("youtu.be") ? id(path[0]) : after(path, "shorts", "live") || id(url.searchParams.get("v")), at && /^\w+$/.test(at) ? "&t=" + at : "");
    }
    case "vimeo.com": return link("https://vimeo.com/", id(path[0]));
    case "player.vimeo.com": return link("https://vimeo.com/", after(path, "video"));
    case "twitch.tv": return link("https://www.twitch.tv/videos/", after(path, "videos", "video", "v"));
    case "player.twitch.tv": return link("https://www.twitch.tv/videos/", id(url.searchParams.get("video")?.replace(/^v/, "")));
    case "bilibili.com": case "m.bilibili.com": return link("https://www.bilibili.com/video/", after(path, "video"));
    case "medal.tv": return link("https://medal.tv/clips/", after(path, "clips"));
    case "outplayed.tv": return link("https://outplayed.tv/media/", path.length === 2 ? id(path[1]) : null);
    default: return null;
  }
}
export const BAD_LINK = "This video link is not supported. The submission guidelines list every platform you can use.";
