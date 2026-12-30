import { maakAanvraag, watOntbreekt } from "@/lib/aanvraag";
import { verwerkAanvraag } from "@/lib/aanvraag-verwerken";
import { cors, isVoorproefje } from "@/lib/herkomst";

/** Alle formulieren van de website komen hier binnen. Foto's gaan vooraf los naar ./foto. */
export const maxDuration = 60;

export const OPTIONS = (req: Request) => new Response(null, { status: 204, headers: cors(req) });

export async function POST(req: Request) {
  const antwoord = (error: string, status: number) => Response.json(error ? { ok: false, error } : { ok: true }, { status, headers: cors(req) });
  const body = await req.json().catch(() => null);
  // Verborgen veld dat een mens nooit invult. Een bot krijgt gewoon "gelukt" te zien.
  if (body?.website) return antwoord("", 200);
  const a = maakAanvraag(body);
  if (!a) return antwoord("We konden je aanvraag niet lezen. Ververs de pagina en probeer het nog eens.", 400);
  const mist = watOntbreekt(a);
  if (mist) return antwoord(mist, 400);
  return (await verwerkAanvraag(a, isVoorproefje(req))) ? antwoord("", 200) : antwoord("Het versturen lukte niet.", 500);
}
