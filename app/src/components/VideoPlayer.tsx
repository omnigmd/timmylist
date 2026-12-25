// AREDL's VideoPlayer: YouTube, Medal and Twitch (videos and clips) links play inline; anything else says it isn't supported.
type VideoId = { provider: "Youtube" | "Medal" | "Twitch" | "Bilibili" | "Unknown"; id: string | null; start: string | null };
const UNKNOWN: VideoId = { provider: "Unknown", id: null, start: null };

export function getVideoIdFromURL(raw?: string | null): VideoId {
  if (!raw) return UNKNOWN;
  try {
    const url = new URL(raw);
    const h = url.hostname;
    if (["youtube.com", "youtu.be", "www.youtube.com", "m.youtube.com"].includes(h)) {
      const start = url.searchParams.get("t") || url.searchParams.get("start") || null;
      if (h === "youtu.be") return { provider: "Youtube", id: url.pathname.slice(1), start };
      return { provider: "Youtube", id: url.searchParams.get("v"), start };
    }
    if (["medal.tv", "www.medal.tv"].includes(h)) { const p = url.pathname.split("/").filter(Boolean); return { provider: "Medal", id: p[p.length - 1], start: null }; }
    if (["twitch.tv", "www.twitch.tv", "m.twitch.tv", "clips.twitch.tv"].includes(h)) {
      const p = url.pathname.split("/").filter(Boolean), start = url.searchParams.get("t") || null;
      if (h === "clips.twitch.tv" && p[0]) return { provider: "Twitch", id: p[0], start };
      if ((p[0] === "videos" || p[0] === "clip") && p[1]) return { provider: "Twitch", id: p[1], start };
      if (p[1] === "clip" && p[2]) return { provider: "Twitch", id: p[2], start };
    } else if (["bilibili.com", "www.bilibili.com", "m.bilibili.com", "b23.tv"].includes(h)) {
      const p = url.pathname.split("/").filter(Boolean);
      if (h === "b23.tv" && p[0]) return { provider: "Bilibili", id: p[0], start: null };
      if (p[0] === "video" && p[1]) return { provider: "Bilibili", id: p[1], start: null };
    }
  } catch { /* not a link */ }
  return UNKNOWN;
}

const FRAME = "relative w-full aspect-video h-full overflow-hidden rounded-2xl focus:outline-none";
export function VideoPlayer({ videoUrl, title }: { videoUrl: string; title?: string }) {
  const { provider, id, start } = getVideoIdFromURL(videoUrl);
  const host = typeof window === "undefined" ? "localhost" : window.location.hostname;
  switch (provider) {
    case "Youtube":
      return (
        <div className="relative w-full aspect-video h-full overflow-hidden rounded-2xl">
          <iframe className="w-full h-full" src={"https://www.youtube.com/embed/" + (id || "") + "?rel=0" + (start ? "&start=" + parseInt(start) : "")} title={title || "YouTube video player"} allowFullScreen loading="lazy" />
        </div>
      );
    case "Medal":
      return <iframe title="Medal.tv Video Player" src={"https://medal.tv/clip/" + id + "?autoplay=0&loop=0&controls=1&muted=0&start=" + (start || 0)} className={FRAME} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />;
    case "Twitch":
      if (!id) return null;
      if (/^\d+$/.test(id)) return <iframe title="Twitch Video Player" src={"https://player.twitch.tv/?video=" + id + "&parent=" + host} className={FRAME} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />;
      return <iframe title="Twitch Clip Player" src={"https://clips.twitch.tv/embed?clip=" + id + "&parent=" + host} className={FRAME} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />;
    default:
      return <div className="w-full aspect-video h-full flex items-center justify-center bg-background rounded-2xl"><p className="text-secondary-foreground">Unsupported video provider</p></div>;
  }
}
