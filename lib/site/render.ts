/**
 * Zet de auto's uit het dashboard in het ontwerp.
 *
 * Het ontwerp zelf komt uit de repo Funnelbricks/jg-mobility: `python build.py live <deze map>`
 * schrijft ontwerp.json en public/site. Pas die twee dus nooit met de hand aan.
 */
import type { Auto } from "../autos";
import { leaseMaandbedrag } from "../lease";
import { prijsWeergave } from "../prijs";
import { bodytypeLabel, isBedrijfswagen, isMargeAuto } from "../voertuig";
import ontwerp from "./ontwerp.json";

export { ontwerp };
export const SITE = "https://www.jgmobility.nl";
const TEL = "+31621331374";
export const wa = (tekst: string) => `https://wa.me/31621331374?text=${encodeURIComponent(tekst)}`;

export const esc = (s: unknown) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Tekst uit dashboard of blog: huisstijl zonder gedachtestreepjes. Nog niet ge-escaped. */
export const netjes = (s: string) =>
  s.replace(/\u00ad/g, "").replace(/(\d)\s*[\u2013\u2014]\s*(\d)/g, "$1 tot $2").replace(/\s*[\u2013\u2014]\s*/g, ", ").trim();

export const icoon = (naam: keyof typeof ontwerp.iconen) => ontwerp.iconen[naam];
export const knop = (tekst: string, href: string, klas = "knop") => `<a class="${klas}" href="${href}">${tekst}${icoon("arrow-right")}</a>`;
export const vul = (html: string, waarden: Record<string, string | number>) =>
  html.replace(/<!--([A-Z_]+)-->/g, (heel, naam) => (naam in waarden ? String(waarden[naam]) : heel));

const getal = (n: number) => n.toLocaleString("nl-NL");
const kaarten = ontwerp.kaart as Record<string, { merk: string; naam: string; woord: string; cqw: number; beeld: string; los: string }>;
type Detail = { tekst: string[]; opties: [string, string[]][]; bij: string; fotos?: number; sprint?: number; top?: number };
const details = ontwerp.detail as unknown as Record<string, Detail>;

/** Eigen tekst bij een auto. Schrijft Jimi in het dashboard een andere omschrijving, dan wint die. */
const detailVan = (a: Auto) => {
  const d = details[a.id];
  return d && (a.omschrijving ?? "").startsWith(d.bij) ? d : undefined;
};

/** "TRANSIT CUSTOM" -> "Transit Custom", en "FIAT 500" van Fiat -> "500". */
export function modelnaam(a: Pick<Auto, "id" | "merk" | "model">): string {
  const eigen = kaarten[a.id];
  if (eigen) return eigen.naam;
  const kaal = a.model.toLowerCase().startsWith(`${a.merk.toLowerCase()} `) ? a.model.slice(a.merk.length + 1) : a.model;
  return kaal.replace(/\b[A-Z]{4,}\b/g, (w) => w[0] + w.slice(1).toLowerCase());
}
export const naam = (a: Auto) => `${a.merk} ${modelnaam(a)}`;
export const pad = (a: Auto) => `/aanbod/${a.slug || a.id}`;

/** Laatste geldige dag als jjjjmmdd. RDW geeft "20261212", het dashboard "12-2026" of "15-01-2027". */
export function apkTot(waarde = ""): string {
  const s = waarde.trim();
  if (/^\d{8}$/.test(s)) return s;
  const m = /^(?:(\d{1,2})-)?(\d{1,2})-(\d{4})$/.exec(s);
  return m ? `${m[3]}${m[2].padStart(2, "0")}${(m[1] ?? "31").padStart(2, "0")}` : "";
}
const vandaag = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Amsterdam" }).replace(/-/g, "");
/** De RDW gaat voor. Verlopen? Dan hoort er een nieuwe APK bij de auto. */
export function apkTekst(rdw: string | undefined, dashboard: string | undefined, nu = vandaag()): string {
  const bron = apkTot(rdw) ? rdw! : dashboard ?? "";
  const tot = apkTot(bron);
  if (!tot) return "";
  if (tot < nu) return "Nieuw bij aankoop";
  return /^\d{8}$/.test(bron) ? datum(bron) : bron.trim();
}
const datum = (s = "") => (/^\d{8}$/.test(s) ? `${s.slice(6)}-${s.slice(4, 6)}-${s.slice(0, 4)}` : "");

type Rdw = Record<string, string>;
/** Openbare RDW-gegevens, een dag bewaard. Reageert de RDW niet, dan bouwt de pagina op het dashboard. */
export async function rdw(kenteken = ""): Promise<Rdw> {
  const k = kenteken.replace(/[^a-z0-9]/gi, "").toUpperCase();
  if (k.length !== 6) return {};
  try {
    const [auto, brandstof] = await Promise.all(
      ["m9d7-ebf2", "8ys7-d773"].map(async (set) => {
        const r = await fetch(`https://opendata.rdw.nl/resource/${set}.json?kenteken=${k}`, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(6000) });
        if (!r.ok) throw new Error(`RDW ${r.status}`);
        return (await r.json()) as Rdw[];
      }),
    );
    return { ...brandstof[0], ...auto[0] };
  } catch (fout) {
    console.warn("[rdw]", k, fout instanceof Error ? fout.message : fout);
    return {};
  }
}

const foto = (url: string, breed: 128 | 384 | 640 | 1080 | 1920) => `/_next/image?url=${encodeURIComponent(url)}&amp;w=${breed}&amp;q=75`;
const fotosVan = (a: Auto) => (a.fotos ?? []).slice(0, detailVan(a)?.fotos);

function toneel(a: Auto, eerst = false): string {
  const lui = eerst ? "" : ' loading="lazy"';
  const alt = esc(`${naam(a)} uit ${a.bouwjaar}`);
  const k = kaarten[a.id];
  if (k) {
    return `<div class="toneel"><img src="${k.beeld}" alt="${alt}" width="1200" height="900"${lui}><span class="woord" style="--g:${k.cqw}cqw" aria-hidden="true">${esc(k.woord)}</span><img class="los" src="${k.los}" alt="" width="1200" height="900"${lui}></div>`;
  }
  const f = fotosVan(a)[0];
  if (!f) return '<div class="toneel" style="aspect-ratio:4/3"></div>';
  return `<div class="toneel"><img src="${foto(f, 1080)}" srcset="${foto(f, 640)} 640w, ${foto(f, 1080)} 1080w" sizes="(max-width:760px) 84vw, 48vw" alt="${alt}" width="1200" height="900" style="aspect-ratio:4/3;object-fit:cover"${lui}></div>`;
}
const kort = (a: Auto) => esc(`${a.bouwjaar}, ${getal(a.km)} km, ${a.brandstof.toLowerCase()}, ${a.transmissie.toLowerCase()}`);
const prijsTekst = (a: Auto) => {
  const p = prijsWeergave(a);
  return `€ ${getal(p.bedrag)}`;
};

export function koopkaart(a: Auto, eerst = false): string {
  const lease = leaseMaandbedrag(a);
  const onder = [a.prijsExclBtw && "excl. btw", a.gereserveerd ? "gereserveerd" : lease && `of € ${getal(lease)} p/m zakelijk`].filter(Boolean).join(", ");
  return `<a class="kaart" href="${pad(a)}">${toneel(a, eerst)}<div class="kaart-t"><div><h3>${esc(naam(a))}</h3><p>${kort(a)}</p></div><div class="prijs"><b>${prijsTekst(a)}</b><span>${onder}</span></div></div></a>`;
}
export const zoektegel = `<a class="tegel" href="/zoekopdracht"><h3>Toch iets anders in gedachten?</h3><p>Vertel Jimi wat je zoekt, dan kijkt hij mee in zijn netwerk.</p><span class="knop wit">Laat Jimi meezoeken${icoon("arrow-right")}</span></a>`;
const verkochtkaart = (a: Auto) => `<li class="vk"><a href="${pad(a)}">${toneel(a)}<p><b>${esc(naam(a))}</b><span>${a.bouwjaar}, ${getal(a.km)} km</span></p></a></li>`;

/** Autokeuze met filters. Een filter staat er alleen als er in de voorraad iets te kiezen valt. Zelfde opbouw als welke() in build.py. */
function welke(koop: Auto[]): string {
  const keuze = (sleutel: string, titel: string, opties: string, tot = "") =>
    opties && `<label>${titel}<select data-filter="${sleutel}"${tot}><option value="">Alles</option>${opties}</select></label>`;
  const waarden = (v: "merk" | "brandstof" | "transmissie") => {
    const lijst = [...new Set(koop.map((a) => a[v]))].sort();
    return lijst.length > 1 ? lijst.map((w) => `<option>${esc(w)}</option>`).join("") : "";
  };
  const grenzen = (v: "prijs" | "km", treden: number[], voor = "", na = "") =>
    treden.filter((t) => { const n = koop.filter((a) => a[v] <= t).length; return n > 0 && n < koop.length; })
      .map((t) => `<option value="${t}">${voor}${getal(t)}${na}</option>`).join("");
  const filters = keuze("merk", "Merk", waarden("merk")) + keuze("prijs", "Prijs tot", grenzen("prijs", [5000, 7500, 10000, 15000, 20000, 30000, 50000], "€ "), " data-tot")
    + keuze("km", "Kilometers tot", grenzen("km", [50000, 100000, 150000, 200000], "", " km"), " data-tot")
    + keuze("brandstof", "Brandstof", waarden("brandstof")) + keuze("bak", "Schakeling", waarden("transmissie"));
  const rijen = [...koop].sort((a, b) => a.prijs - b.prijs).map((a) => {
    const beeld = kaarten[a.id]?.beeld ?? (fotosVan(a)[0] ? foto(fotosVan(a)[0], 384) : "");
    return `<label class="autorij" data-merk="${esc(a.merk)}" data-prijs="${a.prijs}" data-km="${a.km}" data-brandstof="${esc(a.brandstof)}" data-bak="${esc(a.transmissie)}"><input type="radio" name="auto" id="auto-${a.id}" value="${esc(naam(a))}" data-label="Interesse in">${beeld && `<img src="${beeld}" alt="" width="1200" height="900" loading="lazy">`}<span class="autonaam"><b>${esc(naam(a))}</b>${kort(a)}</span><span class="autoprijs"><b>${prijsTekst(a)}</b></span></label>`;
  }).join("");
  return `<div class="autokies" data-autofilter><div class="filters" hidden>${filters}</div><div class="telling"><p role="status" hidden></p><button class="tekst" type="button" data-wis hidden>Wis filters</button></div>${rijen}<button class="tekst meer" type="button" data-meer hidden></button><label class="autorij"><input type="radio" name="auto" value="Weet ik nog niet" data-label="Interesse in" checked><span class="autonaam"><b>Weet ik nog niet</b>Jimi denkt met je mee.</span></label></div>`;
}

const MAX_VERKOCHT = 24;
const verkooptijd = (a: Auto) => Date.parse(a.verkocht_op ?? "") || 0;
export const teKoop = (autos: Auto[]) => autos.filter((a) => !a.verkocht);

/** Alles wat van de voorraad afhangt, voor de plekken in het ontwerp. */
export function voorraad(autos: Auto[]): Record<string, string | number> {
  const koop = teKoop(autos);
  const weg = autos.filter((a) => a.verkocht).sort((a, b) => verkooptijd(b) - verkooptijd(a));
  // Twee kolommen: bij een oneven aantal (of niets) vult de zoektegel het gat.
  const vulling = koop.length % 2 || !koop.length ? zoektegel : "";
  return {
    KOOP: koop.map((a) => koopkaart(a)).join("") + vulling,
    KOOP_EERST: koop.map((a, i) => koopkaart(a, i < 2)).join("") + vulling,
    VERKOCHT: weg.slice(0, MAX_VERKOCHT).map(verkochtkaart).join(""),
    AANTAL: koop.length,
    TOTAAL: weg.length,
    WELKE: welke(koop),
  };
}

const CARROSSERIE: Record<string, string> = { cabriolet: "Cabrio", stationwagen: "Stationwagen", hatchback: "Hatchback", sedan: "Sedan", MPV: "MPV", coupe: "Coupé", "gesloten opbouw": "Gesloten bestelwagen" };
const meter = (waarde: number, schaal: number, eenheid: string) => {
  const tekst = String(waarde).replace(".", ",");
  return `<div class="meter" role="img" aria-label="${tekst} ${eenheid}"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45" pathLength="100"/><circle class="w" cx="50" cy="50" r="45" pathLength="100" style="--v:${(Math.min(1, waarde / schaal) * 75).toFixed(1)}"/></svg><p aria-hidden="true"><b data-tel="${waarde}">${tekst}</b><span>${eenheid}</span></p></div>`;
};

/** De RDW kent het echte vermogen in kW; het dashboard is vrije tekst. */
export const vermogenPk = (a: Auto, r: Rdw) => Math.round(Number(r.nettomaximumvermogen || 0) * 1.35962) || parseInt(a.vermogen, 10) || 0;

export function autoTekst(a: Auto): string[] {
  const d = detailVan(a);
  if (d) return d.tekst;
  // APK staat apart en actueel op de pagina, en over garantie doet de site geen uitspraak.
  return (a.omschrijving ?? "").split(/\n+/).map((p) => netjes(p.split(/(?<=[.!?])\s+/).filter((z) => !/\bAPK\b|garantie/i.test(z)).join(" "))).filter(Boolean);
}

export function autopagina(a: Auto, autos: Auto[], r: Rdw): string {
  const d = detailVan(a), titel = esc(naam(a)), fotos = fotosVan(a), n = fotos.length, bus = isBedrijfswagen(a);
  const pk = vermogenPk(a, r), lease = leaseMaandbedrag(a), prijs = prijsWeergave(a), rijdt = (v?: string) => Number(v || 0);
  const alt = (k: number) => `${titel}, foto ${k + 1} van ${n}`;
  const img = (f: string, k: number, extra: string) => `<img src="${foto(f, 1080)}" srcset="${foto(f, 640)} 640w, ${foto(f, 1080)} 1080w" sizes="(max-width:760px) 100vw, 60vw" alt="${extra.includes("deco") ? "" : alt(k)}" width="1400" height="1050" style="object-fit:cover" ${extra.replace("deco", "")}>`;
  const balk = fotos.map((f, k) => `<li><button type="button" data-open="fotos" data-foto="${k}" aria-label="Vergroot foto ${k + 1} van ${n}">${img(f, k, k ? 'loading="lazy"' : 'fetchpriority="high"')}</button></li>`).join("");
  const groot = fotos.map((f, k) => `<li><img src="${foto(f, 1920)}" alt="${alt(k)}" width="1400" height="1050" loading="lazy"></li>`).join("");
  const mini = fotos.map((f, k) => `<button type="button" aria-label="Toon foto ${k + 1}"><img src="${foto(f, 384)}" alt="" width="240" height="180" loading="lazy" style="object-fit:cover"></button>`).join("");
  const bladeren = (extra = "") => `<div class="bediening">${extra}<button type="button" data-stap="-1" aria-label="Vorige foto">${icoon("caret-left")}</button><span aria-live="polite">1 / ${n}</span><button type="button" data-stap="1" aria-label="Volgende foto">${icoon("caret-right")}</button></div>`;
  const meters = [pk && meter(pk, bus ? 250 : Math.max(200, pk), "pk"), d?.sprint && meter(d.sprint, 20, "sec 0-100"), d?.top && meter(d.top, 240, "km/u"),
    bus && rijdt(r.laadvermogen) && meter(rijdt(r.laadvermogen), 1500, "kg laden"), bus && rijdt(r.aanhangwagen_middenas_geremd) && meter(rijdt(r.aanhangwagen_middenas_geremd), 3500, "kg trekken")].filter(Boolean).join("");
  const kg = (v?: string) => (rijdt(v) ? `${getal(rijdt(v))} kg` : ""), cm = (v?: string) => (rijdt(v) ? `${v} cm` : "");
  const kolommen: [string, string][][] = [
    [["Carrosserie", CARROSSERIE[r.inrichting] ?? bodytypeLabel(a)], ["Kleur", a.kleur], ["Kilometerstand", `${getal(a.km)} km`], ["Eerste toelating", datum(r.datum_eerste_toelating) || String(a.bouwjaar)], ["APK tot", a.verkocht ? "" : apkTekst(r.vervaldatum_apk, a.apk)], ["Btw of marge", isMargeAuto(a) ? "Marge" : "Btw-auto"]],
    [["Vermogen", r.nettomaximumvermogen ? `${Number(r.nettomaximumvermogen).toLocaleString("nl-NL")} kW (${pk} pk)` : pk ? `${pk} pk` : ""], ["Brandstof", a.brandstof], ["Transmissie", a.transmissie], ["Cilinders", r.aantal_cilinders || a.aantalCilinders || ""], ["Cilinderinhoud", r.cilinderinhoud ? `${getal(Number(r.cilinderinhoud))} cc` : ""], ["Emissieklasse", bus && r.uitlaatemissieniveau ? `Euro ${/\d/.exec(r.uitlaatemissieniveau)?.[0] ?? ""}` : bus ? a.euroklasse ?? "" : ""]],
    [["Zitplaatsen", r.aantal_zitplaatsen ?? ""], ["Lengte", cm(r.lengte)], ["Breedte", cm(r.breedte)], ["Rijklaar gewicht", kg(r.massa_rijklaar)], ["Laadvermogen", bus ? kg(r.laadvermogen) : ""], ["Trekgewicht geremd", kg(r.aanhangwagen_middenas_geremd)], ["Tellerstand", r.tellerstandoordeel ?? a.nap ?? ""]],
  ];
  const specs = `<div class="specs">${kolommen.map((k) => `<dl>${k.filter(([, v]) => v).map(([t, v]) => `<div><dt>${t}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`).join("")}</div><p class="klein">${r.kenteken ? "Technische gegevens uit het register van de RDW. " : ""}${d?.sprint ? "Sprint en topsnelheid zijn fabrieksopgaven. " : ""}${a.verkocht ? "" : ontwerp.apk}</p>`;
  const optielijst = d?.opties ?? (a.opties ?? []).filter((o) => !/aandrijving/i.test(o.categorie)).map((o): [string, string[]] => [o.categorie, o.items.filter((x) => !/afhankelijk van|garantie/i.test(x))]);
  const opties = optielijst.filter(([, l]) => l.length).map(([t, l]) => `<div><h4>${esc(t)}</h4><ul>${l.map((o) => `<li>${icoon("check")}${esc(netjes(o))}</li>`).join("")}</ul></div>`).join("");
  const afspraak = `/contact?auto=${a.id}#afspraak`;
  const actie = a.verkocht ? knop("Laat Jimi zoiets zoeken", "/zoekopdracht", "knop wit") : knop("Plan een proefrit", afspraak, "knop wit");
  const tegels = a.verkocht ? "<p><span>Status</span><b>Verkocht</b></p>"
    : `<p><span>${prijs.achtervoegsel ? "Prijs excl. btw" : "Verkoopprijs"}</span><b>€ ${getal(prijs.bedrag)}</b></p>${lease ? `<p><span>Lease per maand</span><b>€ ${getal(lease)}</b></p>` : ""}`;
  const incl = prijs.achtervoegsel && !a.verkocht ? `<p>De prijs inclusief btw is € ${getal(a.prijs)}.</p>` : "";
  const financ = lease ? `<div class="financ"><p class="bedrag"><b>€ ${getal(lease)}</b> per maand</p><p>Zakelijke lease over 72 maanden, zonder aanbetaling en met een slottermijn van € ${getal(Math.round(a.prijs * 0.15))}.${isMargeAuto(a) ? "" : " De btw betaal je vooraf."} Dit is een indicatie. In de meeste gevallen heb je binnen 24 uur uitslag.</p><div class="knoppen">${knop("Reken zelf verder", "/financial-lease")}${knop("Bespreek het met Jimi", `/contact?soort=leasen&amp;auto=${a.id}#afspraak`, "knop lijn")}</div></div>` : "";
  const mozaiek = n > 10 ? [4, 7, 10].map((k) => `<button type="button" data-open="fotos" data-foto="${k}" aria-label="Open foto ${k + 1} groot">${img(fotos[k], k, 'deco loading="lazy"')}</button>`).join("") : "";
  const ander = teKoop(autos).find((b) => b.id !== a.id);
  const vraag = wa(`Hoi Jimi, ik heb een vraag over de ${naam(a)}.`);
  return `<section class="podium" data-podium>${n ? `<div class="galerij" data-galerij><ul class="spoor">${balk}</ul>${bladeren()}</div>` : ""}
<div class="dash"><div class="dash-naam"><h1>${titel}</h1><p>${a.bouwjaar}, ${getal(a.km)} km, ${esc(a.transmissie.toLowerCase())}${a.gereserveerd && !a.verkocht ? ", gereserveerd" : ""}</p></div>
<div class="meters">${meters}</div><div class="tegels">${tegels}</div>${actie}</div></section>
<section class="wrap blok autoinfo"><h2>Alles over deze auto</h2><div class="autokort"><div class="beschrijving">${autoTekst(a).map((p) => `<p>${esc(p)}</p>`).join("")}${incl}</div>${financ}</div>
<h3>Specificaties</h3>${specs}${opties && `<h3>Opties</h3><div class="opties">${opties}</div>`}</section>
${mozaiek && `<section class="wrap mozaiek" aria-label="Foto's">${mozaiek}<button class="knop wit" type="button" data-open="fotos" data-foto="0">${icoon("images")}Alle ${n} foto's</button></section>`}
<section class="wrap belbalk"><h2>Vraag het Jimi</h2><div>${knop("Auto inruilen", a.verkocht ? "/inruilen" : `/inruilen?auto=${a.id}`, "knop wit")}<a href="mailto:info@jgmobility.nl?subject=${encodeURIComponent(naam(a))}">${icoon("envelope-simple")}info@jgmobility.nl</a><a href="tel:${TEL}">${icoon("phone")}+31 6 21331374</a><a href="${vraag}" target="_blank" rel="noopener">${icoon("whatsapp-logo")}WhatsApp</a></div></section>
${ontwerp.reviews}
${a.verkocht ? "" : `<section class="navy blok"><div class="wrap inruil"><div><h2>Je huidige auto inruilen?</h2><p class="lede">De waarde gaat direct van de ${titel} af.</p></div>${vul(ontwerp.plaat, { ID: a.id })}</div></section>`}
<section class="wrap blok"><h2>${a.verkocht ? "Nu te koop" : "Ook te koop"}</h2><div class="koop2">${ander ? koopkaart(ander) : ""}${zoektegel}</div></section>
${a.verkocht || !n ? `<div data-kooplijn hidden></div>` : `<div class="kooplijn" data-kooplijn inert><img src="${foto(fotos[0], 384)}" alt="" width="240" height="180" style="object-fit:cover"><p><b>${titel}</b><span>€ ${getal(prijs.bedrag)}${prijs.achtervoegsel && " excl. btw"}</span></p>${knop("Plan een proefrit", afspraak, "knop wit")}</div>`}
${n ? `<dialog class="fotodialoog" id="fotos" aria-label="Alle foto's van de ${titel}"><button class="dicht" type="button" data-dicht aria-label="Sluit foto's">${icoon("x")}</button><div class="galerij" data-galerij><ul class="spoor" tabindex="0">${groot}</ul>${bladeren(`<button type="button" data-zoom aria-pressed="false" aria-label="Inzoomen">${icoon("magnifying-glass-plus")}</button>`)}<div class="mini">${mini}</div></div></dialog>` : ""}`;
}

// ── Kop van de pagina en gegevens voor zoekmachines ──

const ORGANISATIE = {
  "@type": "AutoDealer", "@id": `${SITE}/#organization`, name: "JG Mobility", url: SITE,
  description: "Autobedrijf in Barendrecht voor bedrijfswagens en geselecteerde occasions, met inruil, financial lease, taxatie en consignatie.",
  logo: `${SITE}/site/img/logo-navy.png`, image: `${SITE}/site/img/jimi-bmw.webp`, telephone: TEL, email: "info@jgmobility.nl", vatID: "NL005450398B70",
  address: { "@type": "PostalAddress", streetAddress: "Arnhemseweg 10a", postalCode: "2994 LA", addressLocality: "Barendrecht", addressRegion: "Zuid-Holland", addressCountry: "NL" },
  geo: { "@type": "GeoCoordinates", latitude: 51.859917, longitude: 4.514032 },
  hasMap: "https://www.google.com/maps/search/?api=1&query=JG+Mobility+Barendrecht",
  openingHoursSpecification: { "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], opens: "10:00", closes: "21:00" },
  areaServed: ["Barendrecht", "Rotterdam", "Ridderkerk", "Dordrecht", "Zwijndrecht", "Hendrik-Ido-Ambacht", "Spijkenisse", "Capelle aan den IJssel"].map((name) => ({ "@type": "City", name })),
  founder: { "@type": "Person", name: "Jimi Gaillard" }, priceRange: "€€",
  sameAs: ["https://www.instagram.com/jgmobility/", "https://www.facebook.com/profile.php?id=61588831825340", "https://www.tiktok.com/@jg.mobility"],
};

export const kruimels = (stappen: [string, string][]) => ({
  "@type": "BreadcrumbList",
  itemListElement: [["Home", "/"] as [string, string], ...stappen].map(([name, p], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE + (p === "/" ? "" : p) })),
});
export const vragenLd = (lijst: string[][]) => ({ "@type": "FAQPage", mainEntity: lijst.map(([v, a]) => ({ "@type": "Question", name: v, acceptedAnswer: { "@type": "Answer", text: a } })) });
export const lijstLd = (autos: Auto[]) => ({ "@type": "ItemList", numberOfItems: autos.length, itemListElement: autos.map((a, i) => ({ "@type": "ListItem", position: i + 1, name: naam(a), url: SITE + pad(a) })) });
export const autoLd = (a: Auto, r: Rdw) => ({
  "@type": ["Product", "Car"], name: `${naam(a)} uit ${a.bouwjaar}`, url: SITE + pad(a), brand: { "@type": "Brand", name: a.merk }, model: modelnaam(a),
  image: fotosVan(a).slice(0, 6).map((f) => new URL(f, SITE).href), description: autoTekst(a).join(" "), vehicleModelDate: String(a.bouwjaar), color: a.kleur, fuelType: a.brandstof, vehicleTransmission: a.transmissie,
  bodyType: CARROSSERIE[r.inrichting] ?? bodytypeLabel(a), mileageFromOdometer: { "@type": "QuantitativeValue", value: a.km, unitCode: "KMT" }, itemCondition: "https://schema.org/UsedCondition",
  offers: { "@type": "Offer", url: SITE + pad(a), priceCurrency: "EUR", price: a.prijs, itemCondition: "https://schema.org/UsedCondition", availability: `https://schema.org/${a.verkocht ? "SoldOut" : a.gereserveerd ? "LimitedAvailability" : "InStock"}`, seller: { "@id": `${SITE}/#organization` } },
});

export type Pagina = { pad: string; titel: string; oms: string; html: string; ld?: object[]; beeld?: string; soort?: string; status?: number };

/** Maakt van een pagina de volledige HTML. */
export function maak(p: Pagina): string {
  const url = SITE + (p.pad === "/" ? "" : p.pad), titel = esc(p.titel), oms = esc(p.oms), beeld = esc(p.beeld ?? `${SITE}/site/img/hero.jpg`);
  const ld = JSON.stringify({ "@context": "https://schema.org", "@graph": [ORGANISATIE, { "@type": "WebSite", "@id": `${SITE}/#website`, url: SITE, name: "JG Mobility", inLanguage: "nl-NL", publisher: { "@id": `${SITE}/#organization` } }, ...(p.ld ?? [])] }).replace(/</g, "\\u003c");
  const gsc = process.env.NEXT_PUBLIC_GSC_VERIFICATION, ga = process.env.NEXT_PUBLIC_GA_ID;
  const kop = `<title>${titel}</title><meta name="description" content="${oms}">${p.status === 404 ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}"><meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">`}
<meta property="og:type" content="${p.soort ?? "website"}"><meta property="og:locale" content="nl_NL"><meta property="og:site_name" content="JG Mobility"><meta property="og:url" content="${url}"><meta property="og:title" content="${titel}"><meta property="og:description" content="${oms}"><meta property="og:image" content="${beeld}"><meta name="twitter:card" content="summary_large_image">
${gsc ? `<meta name="google-site-verification" content="${esc(gsc)}">` : ""}${p.pad === "/" ? '<link rel="preload" as="image" href="/site/img/hero.jpg" media="(min-width:760px)"><link rel="preload" as="image" href="/site/img/hero-m.jpg" media="(max-width:759px)">' : ""}<script type="application/ld+json">${ld}</script>`;
  const html = vul(p.html, { KOP: kop, CSS: ontwerp.css });
  return ga ? html.replace("<body ", `<body data-ga="${esc(ga)}" `) : html;
}
