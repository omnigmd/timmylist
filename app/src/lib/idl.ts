// The Insane Demon List's levels, for the "idl rank" of Legacy levels (AREDL reads the same public list the same way).
import { useQuery } from "@tanstack/react-query";
export type IdlLevel = { id: string; name: string; position: number; formerRank?: number | null };
const NONE: IdlLevel[] = [];
/** only asks for the list when there is a Legacy level to look up */
export function useIdl(needed = true): IdlLevel[] {
  const { data } = useQuery({ queryKey: ["list_idl"], enabled: needed, staleTime: 3600000, retry: false, queryFn: async () => { const r = await fetch("https://insanedemonlist.com/api/levels"); if (!r.ok) throw new Error("IDL failed to load"); const j = await r.json(); return Array.isArray(j) ? (j as IdlLevel[]) : NONE; } });
  return data ?? NONE;
}
