import type { ReactNode } from "react";
// AREDL's Terms / Privacy page frame.
export function ProsePage({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6">
      <div className="bg-background-dark/80 backdrop-blur-md rounded-xl p-6 md:p-8 shadow-md border border-gray-800">
        <article className="prose prose-invert max-w-none leading-5 [&>*+*]:mt-2 [&_a]:text-primary [&_a]:font-semibold [&_a]:hover:underline">{children}</article>
      </div>
    </div>
  );
}
