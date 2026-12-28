import { Link, createFileRoute } from "@tanstack/react-router";
import { ProsePage } from "../components/Prose";
import { meta } from "../lib/meta";

export const Route = createFileRoute("/privacy")({ head: () => ({ meta: meta({ title: "Privacy Policy", description: "Privacy policy for the Timmylist." }) }), component: Privacy });

function Privacy() {
  return (
    <ProsePage>
      <h1>Privacy Policy</h1>
      <p><strong>Last Updated: December 28, 2026</strong></p>
      <br />
      <p>To use the Timmylist without an account, you don&apos;t have to tell us anything. When you login, we save what your account needs. With Discord that is your ID, your username and your profile picture. With Google it is your name, your picture and your email address, and with a password it is your username and email address. Your email address is never shown to other people.</p>
      <p>Everything else on your profile is up to you, such as a description, your country or a clan. Other people can see it, just like your username, your picture and your records.</p>
      <p>When you submit a record, we save what you fill in: the video, your notes, your device and mod menu, and the link to your raw footage. The list team uses it to check the record. As the <Link to="/guidelines">Submission Guidelines</Link> say, your raw footage stays with the team.</p>
      <p>If your Discord account is connected, our bot can send you a message there when a record of yours was accepted or denied.</p>
      <p>The site also looks at the IP address of a visitor for a moment, to stop spam and attacks. We don&apos;t keep a list of those addresses.</p>
      <br />
      <p>We keep your account and the history of your submissions for as long as you have an account. You can ask us to remove it in the settings. We then delete your profile, your login and your public records. A verification stays with the name of the player, because the list can&apos;t work without it, and we may keep notes about past submissions and bans to stop cheating.</p>
      <br />
      <p>The Timmylist runs on services from other companies. Google stores the accounts and the database, Cloudflare delivers the website, and Discord is there for logging in and for our bot. Videos are played by the site that they are on, for example YouTube. All of them have their own privacy policies.</p>
      <br />
      <p>There are no ads here, and we don&apos;t track you. We only save things in your browser that the site needs, so that you stay logged in and keep your settings and games.</p>
      <br />
      <p>The Timmylist isn&apos;t meant for anyone under 13. If we find out that a younger person made an account, we can close it and delete what belongs to it.</p>
      <br />
      <p>When this policy changes, you will find the new version on this page.</p>
      <p>Do you have a question about your data? Ask us in the Timmylist Discord server.</p>
    </ProsePage>
  );
}
