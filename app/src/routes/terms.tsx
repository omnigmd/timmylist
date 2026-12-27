import { Link, createFileRoute } from "@tanstack/react-router";
import { ProsePage } from "../components/Prose";

export const Route = createFileRoute("/terms")({ head: () => ({ meta: [{ title: "Terms of Service" }, { name: "description", content: "Terms of Service for using the Timmylist." }] }), component: Terms });

function Terms() {
  return (
    <ProsePage>
      <h1>Terms of Service</h1>
      <p><strong>Last Updated: December 2, 2026</strong></p>
      <br />
      <p>The Timmylist is a free, fan-made Geometry Dash list run by its community. It is not affiliated with RobTop Games AB.</p>
      <br />
      <p>Only submit your own completions. Every record needs a video of the whole run, and records must follow the <Link to="/guidelines">Submission Guidelines</Link>.</p>
      <p>The list team can accept, decline or remove records and placements at any time.</p>
      <br />
      <p>Be respectful. No harassment, slurs, spam or anything illegal. Moderators can remove players from the list when rules are broken.</p>
      <br />
      <p>You keep the rights to what you post. By posting it you let the Timmylist show it on the site and in its Discord server.</p>
      <br />
      <p>The site is provided as it is. Placements are opinions of the list team and can change.</p>
    </ProsePage>
  );
}
