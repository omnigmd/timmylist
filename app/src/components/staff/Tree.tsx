// What AREDL's Exif Checker shows: the file's EXIF data and its tracks, as trees you can open (react-json-tree, the library AREDL uses)
import { JSONTree } from "react-json-tree";

type Stream = { codec_type?: string; codec_name?: string; width?: number; height?: number; r_frame_rate?: string; avg_frame_rate?: string; channels?: number; sample_rate?: string; tags?: { handler_name?: string; title?: string; handler?: string } };
const HIDDEN = ["FileAccessDate", "FileInodeChangeDate", "FileModifyDate", "FilePermissions", "FileSize", "FileName", "Directory", "SourceFile", "LocationAccuracyHorizontal"];
const NOISE = [["Warning", "Truncated 'mdat' data"], ["Warning", "Unknown trailer with truncated 'mdat' data"]];
/** "Video #1 • H264 • 1920×1080 • 60.000 fps" */
const title = (s: Stream, i: number) => {
  const kind = s.codec_type ?? "unknown", codec = s.codec_name?.toUpperCase();
  if (kind === "video") {
    const rate = s.r_frame_rate && s.r_frame_rate !== "0/0" ? s.r_frame_rate : s.avg_frame_rate, [a, b] = String(rate || "").split("/").map(Number), fps = a && b ? (a / b).toFixed(3) : undefined;
    return ["Video #" + (i + 1), codec ?? "VIDEO", s.width && s.height ? s.width + "\u00d7" + s.height : undefined, fps && fps + " fps"].filter(Boolean).join(" \u2022 ");
  }
  if (kind === "audio") return ["Audio #" + (i + 1), s.tags?.handler_name ?? s.tags?.title ?? s.tags?.handler, codec ?? "AUDIO", s.channels && s.channels + "ch", s.sample_rate && s.sample_rate + " Hz"].filter(Boolean).join(" \u2022 ");
  return [kind.toUpperCase() + " #" + (i + 1), codec].filter(Boolean).join(" \u2022 ");
};
const Failed = ({ what, error }: { what: string; error?: string }) => <p className="p-2 bg-destructive-transparent border-destructive border rounded">Failed to run {what}: {error ?? "Unknown error"}</p>;

export default function Tree({ probe: p }: { probe: { exif: { data?: Record<string, unknown>[]; error?: string }; ffprobe: { data?: { streams: Stream[] }; error?: string } } }) {
  const exif = Object.fromEntries(Object.entries(p.exif.data?.[0] ?? {}).filter(([k, v]) => !(HIDDEN.includes(k) || k.startsWith("GPS") || NOISE.some(([a, b]) => a === k && String(v).startsWith(b)))));
  const tracks: Record<string, Stream> = {};
  p.ffprobe.data?.streams.forEach((s, i) => { const t = title(s, i); let k = t, n = 2; while (tracks[k]) k = t + " (" + n++ + ")"; tracks[k] = s; });
  return (
    <div className="flex flex-col lg:flex-row w-full gap-2">
      <div className="flex flex-col w-full py-2 gap-2">
        <h2>EXIF Data</h2>
        {p.exif.error && <Failed what="EXIF tool" error={p.exif.error} />}
        {!!p.exif.data?.length && <JSONTree data={exif} hideRoot collectionLimit={1000} invertTheme={false} />}
      </div>
      <div className="flex flex-col w-full py-2 gap-2">
        <h2>Tracks Data</h2>
        {p.ffprobe.error && <Failed what="ffprobe" error={p.ffprobe.error} />}
        {p.ffprobe.data && <JSONTree data={tracks} hideRoot collectionLimit={1000} invertTheme={false} />}
      </div>
    </div>
  );
}
