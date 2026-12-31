import { Resend } from "resend";
import { mailKnop, mailKopje, mailSchil, mailTabel } from "./aanvraag";
import { veilig } from "./veilig";

export { veilig };

/**
 * De ontvangstbevestiging die elk formulier op deze site naar de klant stuurt.
 *
 * WAAROM DIT BESTAAT
 * Alle formulieren mailden alleen naar info@jgmobility.nl. De klant zag een groen vinkje
 * op het scherm en daarna niets meer: geen mail, geen spoor in zijn eigen postvak, geen
 * idee of het echt was aangekomen. Wie twijfelt stuurt het nog een keer, of — vaker — hij
 * kijkt verder bij een ander. Een korte bevestiging haalt die twijfel weg en geeft hem
 * tegelijk ons nummer, zodat hij ons kan bereiken zonder de site terug te hoeven zoeken.
 *
 * ÉÉN HELPER, VIJF FORMULIEREN
 * Contact, afspraak, consignatie, inruil/taxatie en financial lease sturen allemaal
 * hetzelfde soort mail: dezelfde kop, dezelfde belofte, dezelfde contactgegevens, alleen
 * een ander lijstje met wat de klant heeft ingevuld. Dat lijstje is het enige dat de
 * aanroeper hoeft aan te leveren.
 *
 * TWEE REGELS DIE NIET MOGEN VERSCHUIVEN
 * • Deze mail mag een aanvraag nooit laten mislukken. Alles hieronder zit in een try/catch
 *   en geeft niets terug: de aanvraag van de klant is binnen, en of de bevestiging aankomt
 *   is daar niet van afhankelijk. Aanroepen gebeurt bij voorkeur in `after()`, zodat de
 *   klant er ook niet op wacht.
 * • Geen afbeeldingen. De kop is platte tekst op navy. Een logo als bijlage of externe
 *   URL wordt door Gmail en Outlook standaard geblokkeerd; dan staat er een kapot kadertje
 *   boven de belangrijkste mail die wij versturen.
 */

/** Hetzelfde afzenderadres als de meldingen naar info@ — één geverifieerd domein bij Resend. */
const VAN = "JG Mobility Website <noreply@jgmobility.nl>";

const EMAIL = "info@jgmobility.nl";

/** Globaal e-mailcontrole — hetzelfde patroon als de formulierroutes gebruiken. */
const lijktOpEmail = (e: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);

export type Bevestiging = {
  /** E-mailadres van de klant. Leeg of onzinnig? Dan versturen we niets. */
  naar: string;
  /** Het kopje onder "JG Mobility", bijv. "Contactaanvraag". */
  titel: string;
  /** De onderwerpregel van de mail. */
  onderwerp: string;
  /** Eerste alinea. Standaard de belofte van 24 uur. */
  intro?: string;
  /** Wat de klant heeft ingestuurd. Regels zonder waarde vallen weg. */
  regels: { label: string; waarde: string }[];
  /** Optionele slotalinea, bijv. wat er hierna gebeurt. */
  slot?: string;
};

const STANDAARD_INTRO = "Bedankt voor je aanvraag. We nemen binnen 24 uur contact op.";

/**
 * Verstuurt de bevestiging. Geeft niets terug en gooit niets: een mislukte bevestiging is
 * een regel in het log, geen probleem voor de klant.
 */
export async function stuurBevestigingsmail(bevestiging: Bevestiging): Promise<void> {
  const { naar, titel, onderwerp, intro, regels, slot } = bevestiging;
  const adres = naar.trim();
  if (!adres || !lijktOpEmail(adres)) return;

  const rijen = regels.map((r): [string, string] => [r.label, r.waarde]).filter(([, w]) => w);
  const html = mailSchil(veilig(titel), `<p style="margin:0;font-size:15px;line-height:1.7;color:#25324a">${veilig(intro ?? STANDAARD_INTRO)}</p>
${slot ? `<p style="margin:16px 0 0;font-size:15px;line-height:1.7;color:#25324a">${veilig(slot)}</p>` : ""}
${rijen.length ? mailKopje("Dit heb je doorgegeven") + mailTabel(rijen) : ""}
${mailKopje("Liever direct contact?")}${mailKnop("https://wa.me/31621331374", "App Jimi", true)}${mailKnop("tel:+31621331374", "Bellen", false)}`);

  try {
    // .trim() op de key: onzichtbare tekens (zoals een BOM) uit het plakken in Vercel
    // laten Resend anders struikelen op de Authorization-header. Zelfde reden als in
    // de routes die de melding naar info@ versturen.
    const resend = new Resend((process.env.RESEND_API_KEY ?? "").trim());
    const { error } = await resend.emails.send({
      from: VAN,
      to: adres,
      replyTo: EMAIL,
      subject: onderwerp,
      html,
    });
    if (error) console.error("Bevestigingsmail naar klant mislukt:", error);
  } catch (e) {
    console.error("Bevestigingsmail naar klant mislukt:", e);
  }
}
