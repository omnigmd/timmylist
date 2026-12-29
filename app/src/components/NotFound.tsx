// AREDL's "Not Found" and error pages, exactly (its NotFoundComponent with customNotFound, and ErrorComponent)
import { CircleQuestionMark, TriangleAlert } from "lucide-react";

export function NotFoundInline({ text }: { text?: string }) {
  return (
    <div className="gap-2 flex flex-col items-center justify-center">
      <div className="flex gap-2 w-full self-center items-center justify-center m-auto flex-row">
        <CircleQuestionMark size={48} className="text-primary" aria-hidden="true" />
        <div className="border-l-2 border-secondary-light p-2">
          <p className="text-2xl text-secondary-foreground">{text || "Not Found"}</p>
        </div>
      </div>
    </div>
  );
}
export function NotFound({ text }: { text?: string }) {
  return (
    <div className="bg-background-dark w-full min-h-[calc(100vh-150px)] p-4 rounded-2xl flex flex-col items-center justify-center">
      <NotFoundInline text={text} />
    </div>
  );
}

/** AREDL's ApiErrorComponent: what a part of a page shows when it couldn't be read */
export function ApiError({ error }: { error: unknown }) {
  const e = error as { status?: number; message?: string } | null;
  return (
    <div className="flex w-full self-center items-center justify-center m-auto flex-row">
      <h1 className="text-5xl w-fit p-2 text-primary">{e?.status ?? "500"}</h1>
      <p className="text-xl border-l-2 border-secondary-light p-2 text-secondary-foreground">{e?.message}</p>
    </div>
  );
}

// AREDL: "An error occured:" (its spelling) and the message, cut to 240 characters with the whole of it on hover
export function ErrorPage({ error }: { error: unknown }) {
  const msg = error instanceof Error ? error.message : typeof error === "string" ? error : "An unexpected error occurred.";
  const short = msg.length > 240 ? msg.slice(0, 240) + "..." : msg;
  return (
    <div className="bg-background-dark w-full min-h-[calc(100vh-150px)] p-4 rounded-2xl flex flex-col items-center justify-center">
      <div className="gap-2 flex flex-col h-full items-center justify-center">
        <div className="flex gap-2 w-full self-center items-center justify-center m-auto flex-row">
          <TriangleAlert size={48} className="text-primary" aria-hidden="true" />
          <div className="border-l-2 border-secondary-light px-2">
            <p className="text-xl text-secondary-light">An error occured:</p>
            <p className="text-2xl text-secondary-foreground" title={msg}>{short}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
