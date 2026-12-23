import { classic } from "../lib/ui";
import { GitHubIcon } from "./icons";

// AREDL's footer, word for word, with the Timmylist's own links.
export function Footer() {
  return (
    <div className="w-full p-2 text-center text-sm text-secondary-light py-4 bg-background-dark [&_a]:underline [&_a]:hover:text-primary">
      <p>© 2022 - {new Date().getFullYear()} timmylist.org</p>
      <p>This site is in no way affiliated with RobTop Games AB</p>
      <div className="mt-1 flex flex-wrap justify-center divide-x-2 [&_a]:px-2">
        <a href={classic("terms")}>Terms of Service</a>
        <a href={classic("privacy")}>Privacy Policy</a>
        <a href={classic("guidelines")}>Submission Guidelines</a>
        <a href="/api/v2/docs">API Documentation</a>
      </div>
      <div className="mt-1 flex gap-2 justify-center">
        <a href="https://github.com/omnigmd/timmylist" target="_blank" rel="noopener" aria-label="GitHub">
          <GitHubIcon />
        </a>
      </div>
    </div>
  );
}
