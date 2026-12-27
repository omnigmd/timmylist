import { createFileRoute } from "@tanstack/react-router";
import { ProsePage } from "../components/Prose";

export const Route = createFileRoute("/privacy")({ head: () => ({ meta: [{ title: "Privacy Policy" }, { name: "description", content: "Privacy policy for the Timmylist." }] }), component: Privacy });

function Privacy() {
  return (
    <ProsePage>
      <h1>Privacy Policy</h1>
      <p><strong>Last Updated: December 2, 2026</strong></p>
      <br />
      <p>The Timmylist keeps only what it needs to run the list.</p>
      <br />
      <p>Stored: your username and profile picture, the records you submit, your level ratings and the settings you choose. Sign-in is handled by Firebase.</p>
      <p>Public: your username, profile and records.</p>
      <br />
      <p>Some preferences are kept in your browser only.</p>
      <br />
      <p>To have your account data removed, ask a list admin.</p>
    </ProsePage>
  );
}
