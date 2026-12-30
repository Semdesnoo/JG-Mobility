/**
 * Eén aanvraag van de website, los van de vraag waar hij heen gaat.
 *
 * `regels` is letterlijk wat de klant op zijn scherm invulde: [vraag, antwoord]. De mail en
 * het dashboard tonen allebei die regels, zodat ze nooit van elkaar kunnen verschillen.
 * Alles wat we apart nodig hebben (kenteken, telefoon) lezen we er hier uit.
 *
 * Geen servercode in dit bestand: `npx tsx lib/aanvraag.check.ts` controleert het los.
 */
import { veilig } from "./veilig";

export const SOORTEN = {
  afspraak: { onderwerp: "Afspraakverzoek via de website", kop: "Nieuw afspraakverzoek", klant: "afspraakverzoek", slot: "Je afspraak staat vast zodra Jimi hem bevestigt. Komt het moment niet uit, dan stelt hij meteen een ander moment voor." },
  taxatie: { onderwerp: "Taxatieaanvraag via de website", kop: "Nieuwe taxatieaanvraag", klant: "taxatieaanvraag", slot: "Jimi bekijkt je auto en komt bij je terug met een bod. Je beslist zelf of je het aanneemt." },
  inruil: { onderwerp: "Inruilaanvraag via de website", kop: "Nieuwe inruilaanvraag", klant: "inruilaanvraag", slot: "Jimi bekijkt je auto en neemt contact op met een inruilvoorstel." },
  consignatie: { onderwerp: "Consignatie-aanvraag via de website", kop: "Nieuwe consignatie-aanvraag", klant: "consignatie-aanvraag", slot: "Jimi bekijkt je auto en bespreekt met je wat een realistische vraagprijs is." },
  zoekopdracht: { onderwerp: "Zoekopdracht via de website", kop: "Nieuwe zoekopdracht", klant: "zoekopdracht", slot: "Jimi kijkt mee in zijn netwerk en neemt contact op zodra hij iets passends ziet." },
  vraag: { onderwerp: "Vraag via de website", kop: "Nieuwe vraag", klant: "vraag", slot: "" },
} as const;

export type Soort = keyof typeof SOORTEN;
export type Regel = [string, string];

export type Aanvraag = {
  id: string;
  soort: Soort;
  regels: Regel[];
  naam: string;
  telefoon: string;
  email: string;
  kenteken: string;
  /** Wat de RDW bij het kenteken gaf. Leeg als de klant verder ging zonder treffer. */
  voertuig: { merk: string; model: string; jaar: string };
  km: string;
  bedrag: string;
  /** De auto uit ons aanbod waar het over gaat. */
  autoId: number | null;
  autoNaam: string;
  /** JJJJ-MM-DD, alleen bij een afspraak. */
  dag: string;
  tijd: string;
  bericht: string;
  /** Hoeveel foto's de klant koos. Komen er minder aan, dan melden we dat. */
  fotosGekozen: number;
};

export const MAX_FOTOS = 30;
export const isId = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(s);
export const emailGoed = (s: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s);

const tekst = (w: unknown, max: number) => (typeof w === "string" ? w.trim().slice(0, max) : "");
const object = (w: unknown) => (w !== null && typeof w === "object" ? (w as Record<string, unknown>) : {});
const getal = (s: string) => {
  const cijfers = s.replace(/\D/g, "").slice(0, 9);
  return cijfers ? Number(cijfers).toLocaleString("nl-NL") : "";
};

/** Maakt van ruwe invoer een nette aanvraag. Vertrouwt niets: elk veld is begrensd. */
export function maakAanvraag(ruw: unknown): Aanvraag | null {
  const b = object(ruw);
  if (!isId(b.id) || typeof b.soort !== "string" || !Object.hasOwn(SOORTEN, b.soort)) return null;
  const regels = (Array.isArray(b.regels) ? b.regels : [])
    .slice(0, 40)
    .map((r): Regel => (Array.isArray(r) ? [tekst(r[0], 60), tekst(r[1], 3000)] : ["", ""]))
    .filter(([label, waarde]) => label && waarde);
  const w = (label: string, max = 200) => (regels.find(([l]) => l === label)?.[1] ?? "").slice(0, max);
  const v = object(b.voertuig);
  const interesse = w("Interesse in");
  const dag = tekst(b.dag, 10);
  return {
    id: b.id,
    soort: b.soort as Soort,
    regels,
    naam: w("Naam", 120),
    telefoon: w("Telefoon", 40),
    email: w("E-mail", 160),
    kenteken: w("Kenteken", 12).toUpperCase().replace(/[^A-Z0-9-]/g, ""),
    voertuig: { merk: tekst(v.merk, 60), model: tekst(v.model, 100), jaar: tekst(v.jaar, 4) },
    km: getal(w("Kilometerstand")),
    bedrag: getal(w("In gedachten")),
    autoId: Number.isSafeInteger(b.autoId) && Number(b.autoId) > 0 && Number(b.autoId) < 2 ** 31 ? Number(b.autoId) : null,
    autoNaam: interesse === "Weet ik nog niet" ? "" : interesse,
    dag: /^\d{4}-\d{2}-\d{2}$/.test(dag) ? dag : "",
    tijd: w("Tijd", 10),
    bericht: w("Vraag", 3000) || w("Bijzonderheden", 3000) || w("Extra wensen", 3000),
    fotosGekozen: Math.min(MAX_FOTOS, Math.max(0, Math.trunc(Number(b.fotosGekozen)) || 0)),
  };
}

/** Wat er nog ontbreekt, of een lege tekst als alles klopt. Zelfde eisen als op het formulier. */
export function watOntbreekt(a: Aanvraag): string {
  if (!a.naam) return "Vul je naam in.";
  if (a.telefoon.replace(/\D/g, "").length < 10) return "Vul een volledig telefoonnummer in.";
  if (a.email && !emailGoed(a.email)) return "Dat e-mailadres lijkt niet te kloppen.";
  if (a.soort === "afspraak" && (!a.dag || !a.tijd)) return "Kies een dag en een tijd.";
  if (["taxatie", "inruil", "consignatie"].includes(a.soort) && !a.kenteken) return "Vul je kenteken in.";
  if (a.soort === "vraag" && !a.bericht) return "Vul je vraag in.";
  return "";
}

export const autoVanKlant = (a: Aanvraag) => [a.voertuig.merk, a.voertuig.model, a.voertuig.jaar].filter(Boolean).join(" ");

/** Onderwerp waaraan Jimi in zijn postvak ziet waar het over gaat, zonder de mail te openen. */
export function mailOnderwerp(a: Aanvraag): string {
  const over =
    a.soort === "afspraak" ? [a.regels.find(([l]) => l === "Dag")?.[1], a.tijd].filter(Boolean).join(" om ")
    : a.soort === "zoekopdracht" ? a.regels.find(([l]) => l === "Zoekt")?.[1] ?? ""
    : [a.kenteken, autoVanKlant(a)].filter(Boolean).join(" ");
  return [`${SOORTEN[a.soort].kop}${a.naam ? ` van ${a.naam}` : ""}`, over].filter(Boolean).join(": ").replace(/\s+/g, " ");
}

const CONTACT = ["Naam", "Telefoon", "E-mail"];
const DASHBOARD = "https://jg-mobility-dashboard.vercel.app/admin/dashboard";

/** De mail aan Jimi. Tabellen en inline stijl, want Outlook kent niets anders. Overal rechte hoeken. */
export function mailVoorJimi(a: Aanvraag, fotos: string[], melding = ""): string {
  const cijfers = a.telefoon.replace(/\D/g, "").replace(/^0(?=[1-9])/, "31").replace(/^00/, "");
  const knop = (href: string, label: string, vol: boolean) =>
    `<a href="${veilig(href)}" style="display:inline-block;margin:0 8px 8px 0;padding:13px 22px;font-size:14px;font-weight:bold;text-decoration:none;border:1px solid #001337;${vol ? "background:#001337;color:#ffffff" : "background:#ffffff;color:#001337"}">${label}</a>`;
  const rijen = a.regels
    .filter(([l]) => !CONTACT.includes(l))
    .map(([l, w]) => `<tr><td style="padding:11px 16px 11px 0;border-bottom:1px solid #e2e8f0;font-size:13px;color:#5b6578;vertical-align:top;width:150px">${veilig(l)}</td><td style="padding:11px 0;border-bottom:1px solid #e2e8f0;font-size:14px;color:#001337;font-weight:bold;white-space:pre-wrap">${veilig(w)}</td></tr>`)
    .join("");
  const kopje = (t: string) => `<p style="margin:28px 0 6px;font-size:16px;font-weight:bold;color:#001337">${t}</p>`;
  return `<div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;border:1px solid #e2e8f0">
<div style="background:#001337;padding:24px 30px;text-align:center"><h1 style="color:#ffffff;font-family:Georgia,serif;margin:0;font-size:24px">JG Mobility</h1><p style="color:#c3cbdb;font-size:13px;margin:8px 0 0">${SOORTEN[a.soort].kop}</p></div>
<div style="padding:30px;background:#ffffff">
${melding ? `<p style="margin:0 0 22px;padding:14px 16px;background:#fef3c7;font-size:14px;line-height:1.5;color:#001337">${veilig(melding)}</p>` : ""}
<p style="margin:0;font-size:22px;font-weight:bold;color:#001337">${veilig(a.naam || a.email || a.telefoon)}</p>
<p style="margin:6px 0 18px;font-size:14px;color:#5b6578">${[a.telefoon, a.email].filter(Boolean).map(veilig).join(" &nbsp; ")}</p>
<div>${a.telefoon ? knop(`tel:+${cijfers}`, "Bellen", true) + knop(`https://wa.me/${cijfers}`, "WhatsApp", false) : ""}${a.email ? knop(`mailto:${a.email}`, "E-mailen", false) : ""}</div>
${kopje("Wat is er ingevuld")}<table style="width:100%;border-collapse:collapse;border-top:1px solid #e2e8f0">${rijen}</table>
${fotos.length ? `${kopje(`Foto's (${fotos.length})`)}<p style="margin:0;font-size:14px;line-height:2">${fotos.map((u, i) => `<a href="${veilig(u)}" style="color:#001337;margin-right:14px;white-space:nowrap">Foto ${i + 1}</a>`).join(" ")}</p>` : ""}
<p style="margin:28px 0 0"><a href="${DASHBOARD}" style="color:#001337;font-size:14px;font-weight:bold">Open het dashboard</a></p>
</div></div>`;
}
