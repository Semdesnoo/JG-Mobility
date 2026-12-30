import { put } from "@vercel/blob";
import { isId, MAX_FOTOS } from "@/lib/aanvraag";
import { cors } from "@/lib/herkomst";

/**
 * Eén foto per verzoek, want Vercel neemt hooguit 4,5 MB per keer aan. Zo kunnen er dertig mee.
 * Het volgnummer zit in de bestandsnaam: opnieuw proberen overschrijft dezelfde foto, en meer
 * dan dertig per aanvraag kan niet.
 */
export const maxDuration = 60;
const MAX_BYTES = 4 * 1024 * 1024;

export const OPTIONS = (req: Request) => new Response(null, { status: 204, headers: cors(req) });

/** Kijkt naar de bytes zelf. Het type dat de browser meestuurt is maar een bewering. */
function soortBeeld(b: Buffer): "jpg" | "png" | "webp" | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return "png";
  if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return "webp";
  return null;
}

export async function POST(req: Request) {
  const antwoord = (error: string, status: number) => Response.json(error ? { ok: false, error } : { ok: true }, { status, headers: cors(req) });
  if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) return antwoord("Foto's opslaan kan nu niet.", 503);
  const vraag = new URL(req.url).searchParams;
  const id = vraag.get("id"), nr = Number(vraag.get("nr"));
  if (!isId(id) || !Number.isInteger(nr) || nr < 1 || nr > MAX_FOTOS) return antwoord("Onbekende foto.", 400);
  if (Number(req.headers.get("content-length")) > MAX_BYTES) return antwoord("Deze foto is te groot.", 413);
  const bytes = Buffer.from(await req.arrayBuffer());
  if (bytes.length > MAX_BYTES) return antwoord("Deze foto is te groot.", 413);
  const ext = soortBeeld(bytes);
  if (!ext) return antwoord("Dit is geen JPG, PNG of WebP.", 400);
  try {
    await put(`aanvragen/${id}/${String(nr).padStart(2, "0")}.${ext}`, bytes, {
      access: "public", addRandomSuffix: false, allowOverwrite: true, contentType: ext === "jpg" ? "image/jpeg" : `image/${ext}`,
    });
    return antwoord("", 200);
  } catch (e) {
    console.error("Foto niet opgeslagen:", e);
    return antwoord("Foto's opslaan lukt nu niet.", 502);
  }
}
