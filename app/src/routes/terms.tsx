import { Link, createFileRoute } from "@tanstack/react-router";
import { ProsePage } from "../components/Prose";
import { meta } from "../lib/meta";

export const Route = createFileRoute("/terms")({ head: () => ({ meta: meta({ title: "Terms of Service", description: "Terms of Service for using the Timmylist." }) }), component: Terms });

function Terms() {
  return (
    <ProsePage>
      <h1>Terms of Service</h1>
      <p><strong>Last Updated: December 28, 2026</strong></p>
      <br />
      <p>These are the rules for using the Timmylist, its website and everything that belongs to it. By using it, you agree to them. If you don&apos;t agree, please don&apos;t use the Timmylist.</p>
      <br />
      <p>The Timmylist is meant for people who are 13 or older. Discord and Google have age rules of their own, and those count for you as well when you login with them.</p>
      <p>You can login with Discord, with Google, or with a password that you choose yourself. Keep your account safe: what happens with it is your responsibility.</p>
      <p>Everyone has one account and doesn&apos;t share it. A second one is only fine when a staff member has agreed to it.</p>
      <p>You can ask us to remove your account in the settings. We then delete your profile, your login and your public records. A verification stays, because the list needs it, and we may keep notes about past submissions and bans to stop cheating. If you only want to disappear from the leaderboard, you can also mark your account as unranked.</p>
      <br />
      <p>Only send in completions that are real and your own. Don&apos;t insult, threaten or harass anyone, and don&apos;t pretend to be someone else.</p>
      <p>Spam, harmful links or files and anything illegal don&apos;t belong here. The same goes for attacking the site or taking advantage of its mistakes.</p>
      <p>You are responsible for everything that you post, such as videos, links and notes. It stays yours, but by posting it you allow us to show it on the website and in our Discord server.</p>
      <p>Records have to follow the <Link to="/guidelines">Submission Guidelines</Link>. Our staff can deny, change, hide or remove whatever breaks them or these terms, and also a video that isn&apos;t suitable for everyone, even if the completion itself is real.</p>
      <p>Do you think that a decision was wrong? Talk to the list team on Discord.</p>
      <br />
      <p>The Timmylist is a free project made by fans. We do our best, but we can&apos;t promise that it is always online, complete or free of mistakes.</p>
      <p>Placements are the opinion of the list team. They can change at any time, just like points, records and profiles.</p>
      <p>Some parts depend on other companies, such as Discord, Google, YouTube and Cloudflare. We can&apos;t do anything about problems on their side.</p>
      <p>When these terms change, you will find the new version on this page. If you keep using the Timmylist after that, you accept it.</p>
      <p>Questions? Ask us in the Timmylist Discord server.</p>
    </ProsePage>
  );
}
