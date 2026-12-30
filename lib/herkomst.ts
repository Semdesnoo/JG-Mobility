/** Het voorproefje van de nieuwe website draait nog op een ander adres en mag hier ook aanvragen afleveren. */
const VOORPROEFJE = "https://funnelbricks.github.io";
const TOEGESTAAN = [VOORPROEFJE, ...(process.env.NODE_ENV === "development" ? ["http://localhost:3484"] : [])];

export const isVoorproefje = (req: Request) => TOEGESTAAN.includes(req.headers.get("origin") ?? "");

export function cors(req: Request): Record<string, string> {
  const vanaf = req.headers.get("origin") ?? "";
  return TOEGESTAAN.includes(vanaf)
    ? { "Access-Control-Allow-Origin": vanaf, "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400", Vary: "Origin" }
    : {};
}
