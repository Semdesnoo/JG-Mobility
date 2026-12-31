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
  taxatie: { onderwerp: "Taxatieaanvraag via de website", kop: "Nieuwe taxatieaanvraag", klant: "taxatieaanvraag", slot: "We rekenen uit wat wij voor je auto kunnen betalen en mailen je ons inkoopbod. Soms kijkt Jimi eerst zelf mee, dan duurt het iets langer. Je beslist zelf of je het aanneemt." },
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

/** Kop en voet van elke mail van de website. Tabellen en inline stijl, want Outlook kent niets anders. Overal rechte hoeken. */
export const mailSchil = (titel: string, inhoud: string) => `<!doctype html>
<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"></head>
<body style="margin:0;padding:0;background:#e9ebee;font-family:Arial,Helvetica,sans-serif;color:#001337">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e9ebee"><tr><td align="center" style="padding:24px 10px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;background:#ffffff">
<tr><td align="center" style="background:#001337;padding:26px 24px"><h1 style="margin:0;font-family:Georgia,serif;font-size:25px;color:#ffffff">JG Mobility</h1><p style="margin:7px 0 0;font-size:13px;color:#c3cbdb">${titel}</p></td></tr>
<tr><td style="padding:28px">${inhoud}</td></tr>
<tr><td style="background:#001337;padding:20px 28px;font-size:12px;line-height:1.7;color:#c3cbdb">JG Mobility<br>Arnhemseweg 10a, 2994 LA Barendrecht<br>+31 6 21331374, info@jgmobility.nl</td></tr>
</table></td></tr></table></body></html>`;
export const mailKopje = (t: string) => `<p style="margin:28px 0 8px;font-size:16px;font-weight:bold;color:#001337">${t}</p>`;
export const mailKnop = (href: string, label: string, vol: boolean) =>
  `<a href="${veilig(href)}" style="display:inline-block;margin:0 8px 8px 0;padding:14px 22px;font-size:14px;font-weight:bold;text-decoration:none;border:1px solid #001337;${vol ? "background:#001337;color:#ffffff" : "background:#ffffff;color:#001337"}">${label}</a>`;
export const mailTabel = (regels: Regel[]) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border-top:1px solid #dfe3e9">${regels
    .filter(([, w]) => w)
    .map(([l, w]) => `<tr><td style="padding:11px 14px 11px 0;border-bottom:1px solid #dfe3e9;font-size:13px;color:#4d5a72;vertical-align:top;width:38%">${veilig(l)}</td><td style="padding:11px 0;border-bottom:1px solid #dfe3e9;font-size:14px;color:#001337;font-weight:bold;white-space:pre-wrap">${veilig(w)}</td></tr>`)
    .join("")}</table>`;

const CONTACT = ["Naam", "Telefoon", "E-mail"];
/** Kleine versie van een klantfoto, zodat een mail met dertig foto's niet zwaar wordt. */
const klein = (u: string) => `https://www.jgmobility.nl/_next/image?url=${encodeURIComponent(u)}&amp;w=384&amp;q=75`;

/** De mail aan Jimi: eerst de auto en de klant, dan alles wat is ingevuld. */
export function mailVoorJimi(a: Aanvraag, fotos: string[], melding = ""): string {
  const cijfers = a.telefoon.replace(/\D/g, "").replace(/^0(?=[1-9])/, "31").replace(/^00/, "");
  const auto = autoVanKlant(a);
  return mailSchil(SOORTEN[a.soort].kop, `${melding ? `<p style="margin:0 0 22px;padding:14px 16px;background:#fef3c7;font-size:14px;line-height:1.5;color:#001337">${veilig(melding)}</p>` : ""}
${auto || a.kenteken ? `<p style="margin:0 0 12px;font-size:22px;font-weight:bold;color:#001337">${veilig(auto || "Auto van de klant")}</p>${a.kenteken ? `<span style="display:inline-block;background:#003399;color:#ffffff;font-size:11px;font-weight:bold;padding:8px 6px;vertical-align:middle">NL</span><span style="display:inline-block;background:#f7d117;color:#001337;font-size:17px;font-weight:bold;letter-spacing:1px;padding:4px 12px;vertical-align:middle">${veilig(a.kenteken)}</span>` : ""}${a.km ? `<span style="display:inline-block;padding:4px 0 4px 14px;font-size:14px;color:#4d5a72;vertical-align:middle">${veilig(a.km)} km</span>` : ""}<div style="height:26px"></div>` : ""}
<p style="margin:0;font-size:18px;font-weight:bold;color:#001337">${veilig(a.naam || a.email || a.telefoon)}</p>
<p style="margin:6px 0 16px;font-size:14px;line-height:1.7;color:#4d5a72">${[a.telefoon, a.email].filter(Boolean).map(veilig).join("<br>")}</p>
<div>${a.telefoon ? mailKnop(`tel:+${cijfers}`, "Bellen", true) + mailKnop(`https://wa.me/${cijfers}`, "WhatsApp", false) : ""}${a.email ? mailKnop(`mailto:${a.email}`, "E-mailen", false) : ""}</div>
${mailKopje("Wat is er ingevuld")}${mailTabel(a.regels.filter(([l]) => !CONTACT.includes(l)))}
${fotos.length ? `${mailKopje(`Foto's (${fotos.length})`)}${fotos.map((u, i) => (i < 9 ? `<a href="${veilig(u)}"><img src="${klein(u)}" width="176" alt="Foto ${i + 1}" style="width:31%;max-width:176px;height:auto;margin:0 1% 8px 0;border:0"></a>` : `<a href="${veilig(u)}" style="color:#001337;font-size:14px;margin-right:14px;white-space:nowrap">Foto ${i + 1}</a>`)).join("")}` : ""}`);
}
