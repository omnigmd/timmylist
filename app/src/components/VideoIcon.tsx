// AREDL's VideoIcon: the button shows where the video is hosted (YouTube, Medal or Twitch; anything else gets YouTube's).
import { getVideoIdFromURL } from "./VideoPlayer";
import { YouTubeIcon } from "./aredl";

export function VideoIcon({ url, className }: { url: string; className?: string }) {
  switch (getVideoIdFromURL(url).provider) {
    case "Medal":
      return (
        <svg xmlns="http://www.w3.org/2000/svg" fill="currentColor" className={className} viewBox="0 0 142 83">
          <title>Medal.tv</title>
          <path d="M37.49 75.53L59.58 62.95C61.38 61.92 61.37 59.31 59.55 58.32L37.13 46.01C35.64 45.2 33.83 46.27 33.83 47.97V73.41C33.83 75.3 35.86 76.47 37.49 75.54V75.53Z" />
          <path d="M104.65 75.53L82.56 62.95C80.76 61.92 80.77 59.31 82.59 58.32L105.01 46.01C106.5 45.2 108.31 46.27 108.31 47.97V73.41C108.31 75.3 106.28 76.47 104.65 75.54V75.53Z" />
          <path d="M138.92 12.07L120.33 0.9C118.98 0.09 117.3 0.07 115.94 0.85L73.2 25.31C71.84 26.09 70.18 26.09 68.82 25.31L26.07 0.85C24.71 0.08 23.03 0.09 21.69 0.9L3.09 12.07C1.75 12.88 0.93 14.32 0.93 15.88V67.51C0.93 69 1.7 70.38 2.95 71.18L18.88 81.27C19.21 81.48 19.87 81.89 20.62 82.36C22.21 83.35 24.26 82.2 24.24 80.33C24.24 79.53 24.24 78.8 24.24 78.35L24.33 32.39C24.33 29.95 26.97 28.43 29.09 29.64L68.7 52.41C70.13 53.23 71.88 53.23 73.3 52.41L112.92 29.64C115.03 28.43 117.66 29.95 117.67 32.39L117.76 78.35C117.76 78.76 117.76 79.5 117.77 80.34C117.78 82.2 119.83 83.33 121.41 82.34C122.11 81.9 122.76 81.5 123.12 81.27L139.05 71.18C140.3 70.38 141.07 69 141.07 67.51V15.88C141.07 14.32 140.25 12.87 138.91 12.07H138.92Z" />
        </svg>
      );
    case "Twitch":
      return (
        <svg xmlns="http://www.w3.org/2000/svg" fill="currentColor" className={className} viewBox="0 0 2400 2800">
          <title>Twitch</title>
          <path d="M500,0L0,500v1800h600v500l500-500h400l900-900V0H500z M2200,1300l-400,400h-400l-350,350v-350H600V200h1600V1300z" />
          <rect x="1700" y="550" width="200" height="600" /><rect x="1150" y="550" width="200" height="600" />
        </svg>
      );
    default:
      return <YouTubeIcon className={className} />;
  }
}
