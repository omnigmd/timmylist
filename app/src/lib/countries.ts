// The countries of AREDL's picker: the iso-3166-1 package without eight places, plus Kosovo and Transnistria, with four shorter names.
import { all } from "iso-3166-1";

const LEFT_OUT = ["010", "336", "239", "260", "334", "744", "581", "849"];
const ADDED = [{ numeric: "926", alpha2: "XK", country: "Kosovo" }, { numeric: "927", alpha2: "TS", country: "Transnistria" }];
const SHORT: Record<string, string> = { "826": "United Kingdom", "410": "South Korea", "643": "Russia", "158": "Taiwan" };

/** [code, name], in AREDL's order */
export const COUNTRIES: [string, string][] = [...all().filter((c) => !LEFT_OUT.includes(c.numeric)), ...ADDED]
  .sort((a, b) => a.country.localeCompare(b.country)).map((c) => [c.alpha2.toLowerCase(), SHORT[c.numeric] || c.country]);
