import { after } from "next/server";
import { Resend } from "resend";
import { list } from "@vercel/blob";
import sql from "@/lib/db";
import { stuurBevestigingsmail } from "@/lib/bevestigingsmail";
import { SOORTEN, MAX_FOTOS, autoVanKlant, mailOnderwerp, mailVoorJimi, type Aanvraag } from "@/lib/aanvraag";

/**
 * Eén weg voor elke aanvraag van de website: eerst in het dashboard, dan de mails.
 *
 * Staat hij in de database, dan is hij niet meer kwijt te raken en hoeft de klant niet op de
 * mail te wachten. Lukt opslaan niet, dan wachten we wel op de mail aan Jimi, en zegt die
 * mail erbij dat het dashboard hem niet heeft. Mislukken ze allebei, dan hoort de klant dat.
 */

const NAAR = "info@jgmobility.nl";
/** Ruim onder de 25 MB die een Gmail-postvak aanneemt, want bijlagen groeien onderweg een derde. */
const MAX_BIJLAGEN = 15 * 1024 * 1024;

let gereed = false;
async function kolommen() {
  if (gereed) return;
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS soort TEXT DEFAULT ''`;
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS gegevens JSONB`;
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS fotos JSONB DEFAULT '[]'`;
  await sql`ALTER TABLE cosignaties ADD COLUMN IF NOT EXISTS fotos JSONB DEFAULT '[]'`;
  await sql`ALTER TABLE cosignaties ADD COLUMN IF NOT EXISTS kenteken TEXT DEFAULT ''`;
  gereed = true;
}

/** Geeft false als deze aanvraag er al stond: de klant drukte twee keer, of zijn verbinding haperde. */
async function bewaar(a: Aanvraag, fotos: string[], notitie: string): Promise<boolean> {
  await kolommen();
  const fotoJson = JSON.stringify(fotos);
  const waarde = (label: string) => a.regels.find(([l]) => l === label)?.[1] ?? "";
  if (a.soort === "consignatie") {
    // Consignatie heeft in het dashboard een eigen traject met contract en verkoop.
    const nu = new Date();
    const datum = nu.toLocaleDateString("nl-NL", { timeZone: "Europe/Amsterdam" });
    const tijd = nu.toLocaleTimeString("nl-NL", { timeZone: "Europe/Amsterdam", hour: "2-digit", minute: "2-digit" });
    const opmerking = [...["Versnellingsbak", "Staat", "Onderhoud"].map((l) => waarde(l) && `${l}: ${waarde(l)}`), a.bericht].filter(Boolean).join("\n");
    const rijen = await sql`
      INSERT INTO cosignaties (id, datum, tijd, naam, email, telefoon, merk, model, bouwjaar, km, kenteken, vraagprijs, opmerking, aantal_fotos, fotos, notitie)
      VALUES (${`web_${a.id}`}, ${datum}, ${tijd}, ${a.naam}, ${a.email}, ${a.telefoon},
        ${a.voertuig.merk || "Auto"}, ${a.voertuig.model || a.kenteken}, ${a.voertuig.jaar}, ${a.km.replace(/\D/g, "")}, ${a.kenteken},
        ${a.bedrag.replace(/\D/g, "")}, ${opmerking}, ${fotos.length}, ${fotoJson}::jsonb, ${notitie})
      ON CONFLICT (id) DO NOTHING RETURNING id`;
    return rijen.length > 0;
  }
  const kmTekst = a.km ? `${a.km} km` : "";
  const gegevens = JSON.stringify({ regels: a.regels, dag: a.dag, tijd: a.tijd });
  const rijen = await sql`
    INSERT INTO leads (id, naam, telefoon, email, bron, interesse, budget, notitie, status,
      onderwerp, kenteken, auto_id, auto_naam, inruil, bericht, bod, soort, gegevens, fotos)
    VALUES (${`web_${a.id}`}, ${a.naam}, ${a.telefoon}, ${a.email}, 'website',
      ${a.autoNaam || waarde("Zoekt") || waarde("Waarvoor")}, ${waarde("Budget")}, ${notitie}, 'nieuw',
      ${SOORTEN[a.soort].onderwerp}, ${a.kenteken}, ${a.autoId}, ${a.autoNaam},
      ${[autoVanKlant(a), kmTekst].filter(Boolean).join(" · ")}, ${a.bericht}, ${a.bedrag},
      ${a.soort}, ${gegevens}::jsonb, ${fotoJson}::jsonb)
    ON CONFLICT (id) DO NOTHING RETURNING id`;
  return rijen.length > 0;
}

export async function verwerkAanvraag(a: Aanvraag, proef = false): Promise<boolean> {
  // De foto's zijn al los geüpload. We vragen de opslag zelf wat er staat, in plaats van
  // adressen uit de browser te vertrouwen.
  let fotos: { url: string; size: number }[] = [];
  if (a.fotosGekozen > 0) {
    try {
      const { blobs } = await list({ prefix: `aanvragen/${a.id}/`, limit: MAX_FOTOS });
      fotos = blobs.sort((x, y) => x.pathname.localeCompare(y.pathname));
    } catch (e) {
      console.error("Foto's bij aanvraag niet opgehaald:", e);
    }
  }
  const mist = a.fotosGekozen - fotos.length;
  const notitie = [
    proef && "Verstuurd vanaf het voorproefje van de nieuwe website.",
    mist > 0 && `${mist} van de ${a.fotosGekozen} foto's kwamen niet aan. Vraag ze op via WhatsApp.`,
  ].filter(Boolean).join(" ");
  const urls = fotos.map((f) => f.url);

  let opgeslagen = false;
  try {
    if (!(await bewaar(a, urls, notitie))) return true;
    opgeslagen = true;
  } catch (e) {
    console.error(`Aanvraag (${a.soort}) niet opgeslagen:`, e);
  }

  const stuurJimi = async (): Promise<boolean> => {
    let ruimte = MAX_BIJLAGEN;
    const bijlagen = fotos.flatMap((f, i) => ((ruimte -= f.size) >= 0 ? [{ filename: `${a.kenteken || "foto"}-${i + 1}.${f.url.split(".").pop()}`, path: f.url }] : []));
    const melding = [!opgeslagen && "Deze aanvraag staat NIET in het dashboard. Voer hem zelf in.", notitie].filter(Boolean).join(" ");
    const resend = new Resend((process.env.RESEND_API_KEY ?? "").trim());
    const verstuur = async (attachments?: typeof bijlagen) => {
      const { error } = await resend.emails.send({
        from: "JG Mobility Website <noreply@jgmobility.nl>",
        to: NAAR,
        ...(a.email ? { replyTo: a.email } : {}),
        subject: `${opgeslagen ? "" : "NIET IN DASHBOARD: "}${proef ? "[Voorproefje] " : ""}${mailOnderwerp(a)}`,
        html: mailVoorJimi(a, urls, melding),
        ...(attachments?.length ? { attachments } : {}),
      });
      if (error) console.error(`Mail aan Jimi mislukt (${a.soort}):`, error);
      return !error;
    };
    try {
      // Struikelt de mail over een bijlage, dan gaat hij zonder. De links staan er dan nog in.
      return (await verstuur(bijlagen)) || (bijlagen.length > 0 && (await verstuur()));
    } catch (e) {
      console.error(`Mail aan Jimi mislukt (${a.soort}):`, e);
      return false;
    }
  };
  const stuurKlant = () =>
    stuurBevestigingsmail({
      naar: a.email,
      titel: "Goed ontvangen",
      onderwerp: `We hebben je ${SOORTEN[a.soort].klant} ontvangen`,
      intro: `Bedankt${a.naam ? `, ${a.naam}` : ""}. Je ${SOORTEN[a.soort].klant} is binnen. We nemen binnen 24 uur contact met je op.`,
      regels: [...a.regels.filter(([l]) => l !== "Foto's"), ["Foto's", urls.length ? `${urls.length} ontvangen` : ""]].map(([label, waarde]) => ({ label, waarde })),
      slot: SOORTEN[a.soort].slot || undefined,
    });

  if (!opgeslagen && !(await stuurJimi())) return false;
  after(async () => {
    if (opgeslagen) await stuurJimi();
    await stuurKlant();
  });
  return true;
}
