/** Pagina's die alleen op jgmobility.nl bestaan: bedrijfswagens, personenauto's, steden en blog. */
import type { Auto } from "../autos";
import { blogPosts, formatDate, type BlogPost } from "../blog";
import { steden, type Stad } from "../steden";
import { isBedrijfswagen } from "../voertuig";
import { modellen, type Bedrijfswagenmodel } from "./modellen";
import { SITE, autoLd, autopagina, esc, icoon, knop, koopkaart, kruimels, lijstLd, maak, naam, netjes, ontwerp, pad as autopad, rdw, teKoop, voorraad, vragenLd, vul, zoektegel, type Pagina } from "./render";

const schil = (body: string) => vul(ontwerp.schil, { BODY: body });
const t = (s: string) => esc(netjes(s));
const kaarten = (autos: Auto[]) => `<div class="koop2">${autos.map((a, i) => koopkaart(a, i < 2)).join("")}${autos.length % 2 || !autos.length ? zoektegel : ""}</div>`;
const uitleg = (kop: string, punten: [string, string][]) => `<section class="lease"><div class="wrap enkel"><h2>${kop}</h2><dl class="uitleg">${punten.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl></div></section>`;
const vraagblok = (lijst: string[][]) => `<section class="wrap blok vragen"><h2>Veelgestelde vragen</h2><div>${lijst.map(([v, a]) => `<details><summary>${v}</summary><p>${a}</p></details>`).join("")}</div></section>`;
const auto = (n: number, een: string, meer: string) => (n === 1 ? `1 ${een}` : `${n} ${meer}`);

const BUSVRAGEN = [
  ["Zijn de prijzen inclusief of exclusief btw?", "Bij een btw-bus staat de prijs exclusief btw, met die vermelding erbij. Op de pagina van de bus vind je ook het bedrag inclusief btw. Bij een marge-bus kun je geen btw terugvragen."],
  ["Kan ik mijn oude bus inruilen?", "Ja. Je krijgt binnen 24 uur een voorstel en de waarde gaat direct van je volgende bus af."],
  ["Kan ik een bedrijfswagen leasen?", "Ja, via financial lease. De bus staat vanaf dag één op naam van je onderneming. Wij verzorgen de aanvraag bij In Lease Auto's."],
  ["Mag mijn bus een zero-emissiezone in?", "Dat hangt af van de emissieklasse en de datum van eerste toelating. Op de pagina over zero-emissiezones lees je hoe het zit."],
];
const AUTOVRAGEN = [
  ["Kan ik een proefrit maken?", "Ja, op afspraak en met een geldig rijbewijs. Je plant je afspraak online of appt met Jimi."],
  ["Kan ik mijn huidige auto inruilen?", "Ja. De taxatie is gratis en de waarde gaat direct van je volgende auto af."],
  ["Krijg ik een nieuwe APK bij mijn auto?", "Ja, als de APK bij verkoop is verlopen. Loopt hij nog, dan neem je de resterende looptijd over."],
];

function bedrijfswagens(autos: Auto[]): Pagina {
  const koop = teKoop(autos).filter(isBedrijfswagen);
  return {
    pad: "/bedrijfswagens", titel: "Bedrijfswagens kopen in Barendrecht | JG Mobility", oms: "Bedrijfswagen of bestelbus kopen in Barendrecht? Bekijk het aanbod van JG Mobility, met inruil en financial lease. Vlak bij Rotterdam, bezoek op afspraak.",
    ld: [kruimels([["Bedrijfswagens", "/bedrijfswagens"]]), lijstLd(koop), vragenLd(BUSVRAGEN)],
    html: schil(`<section class="kopblok wrap"><h1>Bedrijfswagens in Barendrecht</h1><p class="lede">${koop.length ? `Er ${koop.length === 1 ? "staat" : "staan"} nu ${auto(koop.length, "bedrijfswagen", "bedrijfswagens")} te koop.` : "Er staat nu geen bedrijfswagen klaar, maar Jimi zoekt graag met je mee."} Bekijken en proefrijden gaat op afspraak.</p></section>
<section class="wrap">${kaarten(koop)}</section>${ontwerp.bus}
${uitleg("Goed om te weten", [["Btw of marge", "Bij een btw-bus krijg je een factuur met btw, die je als ondernemer meestal terugvraagt. Bij een marge-bus kan dat niet."], ["Laadvermogen", "Dat is het gewicht dat je mag meenemen. Een dubbele cabine of inrichting gaat ervan af, dus reken vooraf uit wat je nodig hebt."], ["Zero-emissiezones", `Rijd je vaak een binnenstad in? <a href="/bedrijfswagens/zero-emissiezones">Lees welke bus er nog in mag</a>.`], ["Inruil en lease", `<a href="/inruilen">Ruil je oude bus in</a> of <a href="/financial-lease">betaal per maand met financial lease</a>.`]])}${vraagblok(BUSVRAGEN)}`),
  };
}

function personenautos(autos: Auto[]): Pagina {
  const koop = teKoop(autos).filter((a) => !isBedrijfswagen(a));
  return {
    pad: "/personenautos", titel: "Occasions in Barendrecht: personenauto's te koop | JG Mobility", oms: "Occasion kopen in Barendrecht? Bekijk de geselecteerde personenauto's van JG Mobility. Inruil mogelijk, proefrit op afspraak en één vast aanspreekpunt.",
    ld: [kruimels([["Personenauto's", "/personenautos"]]), lijstLd(koop), vragenLd(AUTOVRAGEN)],
    html: schil(`<section class="kopblok wrap"><h1>Occasions in Barendrecht</h1><p class="lede">${koop.length ? `Er ${koop.length === 1 ? "staat" : "staan"} nu ${auto(koop.length, "personenauto", "personenauto's")} te koop.` : "Er staat nu geen personenauto klaar, maar Jimi zoekt graag met je mee."} Bekijken en proefrijden gaat op afspraak.</p></section>
<section class="wrap">${kaarten(koop)}</section>
${uitleg("Een occasion kopen bij Jimi", [["Eén aanspreekpunt", "Je hebt van de eerste vraag tot de sleutel contact met Jimi zelf."], ["Gegevens van de RDW", "Bij elke auto zie je de technische gegevens en het oordeel over de tellerstand uit het register van de RDW."], ["Inruilen", `De waarde van je huidige auto gaat direct van de prijs af. <a href="/inruilen">Vraag een voorstel aan</a>.`], ["Papieren geregeld", "Wij regelen het kenteken en de aflevering."]])}${ontwerp.reviews}${vraagblok(AUTOVRAGEN)}`),
  };
}

function model(m: Bedrijfswagenmodel, autos: Auto[]): Pagina {
  const p = `/bedrijfswagens/${m.slug}`, vol = `${m.merk} ${m.naam}`;
  const koop = teKoop(autos).filter((a) => a.model.toLowerCase().includes(m.slug));
  return {
    pad: p, titel: `${vol} kopen in Barendrecht | JG Mobility`, oms: m.oms, ld: [kruimels([["Bedrijfswagens", "/bedrijfswagens"], [vol, p]]), ...(koop.length ? [lijstLd(koop)] : [])],
    html: schil(`<section class="kopblok wrap"><h1>${vol} kopen</h1><p class="lede">${m.intro}</p></section>
<section class="wrap blok">${koop.length ? `<h2>Nu te koop</h2>${kaarten(koop)}` : `<h2>Laat Jimi een ${m.naam} zoeken</h2><p class="lede">Er staat nu geen ${m.naam} in het aanbod. Geef je wensen door, dan kijkt Jimi in zijn netwerk.</p>${knop("Geef je wensen door", `/zoekopdracht?model=${encodeURIComponent(vol)}`)}`}</section>
<article class="wrap blok lees">${m.blokken.map(([k, b]) => `<h2>${k}</h2><p>${b}</p>`).join("")}<h2>Ook de stad in?</h2><p>Vraag altijd naar de emissieklasse en de datum van eerste toelating. Op de pagina over <a href="/bedrijfswagens/zero-emissiezones">zero-emissiezones</a> lees je wat die betekenen.</p>
<h2>Andere bedrijfswagens</h2><ul>${modellen.filter((x) => x !== m).map((x) => `<li><a href="/bedrijfswagens/${x.slug}">${x.merk} ${x.naam}</a></li>`).join("")}<li><a href="/bedrijfswagens">Alle bedrijfswagens</a></li></ul></article>`),
  };
}

// Bron: opwegnaarzes.nl, gelezen op 31-12-2026.
const ZESVRAGEN = [
  ["Mag een Euro 5-bestelbus nog een zero-emissiezone in?", "Nee, vanaf 1 januari 2027 niet meer zonder ontheffing. De landelijke overgangsregeling voor emissieklasse 5 loopt op 31 december 2026 af."],
  ["Tot wanneer mag een Euro 6-bestelbus een zero-emissiezone in?", "Tot 1 januari 2029, als de datum van eerste toelating vóór 1 januari 2025 ligt."],
  ["Ik gebruik mijn bestelbus alleen privé. Geldt de zone dan ook?", "Er is een ontheffing voor bestelauto's die je alleen privé en niet zakelijk gebruikt. Die is verlengd tot 1 januari 2030."],
  ["Mag een nieuwe dieselbus een zero-emissiezone in?", "Nee. Een bestelauto die vanaf 1 januari 2025 voor het eerst op kenteken is gezet, moet uitstootvrij zijn. Er zijn uitzonderingen, bijvoorbeeld voor oldtimers en rolstoelvervoer."],
];
const ZES = (): Pagina => ({
  pad: "/bedrijfswagens/zero-emissiezones", titel: "Zero-emissiezone: welke bestelbus mag er nog in? | JG Mobility", oms: "Euro 5 mag vanaf 1 januari 2027 de zero-emissiezones niet meer in, Euro 6 tot 1 januari 2029. Lees wat dat betekent als je een gebruikte bestelbus koopt.",
  ld: [kruimels([["Bedrijfswagens", "/bedrijfswagens"], ["Zero-emissiezones", "/bedrijfswagens/zero-emissiezones"]]), vragenLd(ZESVRAGEN)],
  html: schil(`<article class="wrap kopblok lees"><h1>Welke bestelbus mag een zero-emissiezone nog in?</h1><p>Bijgewerkt op 31 december 2026</p>
<p><b>Kort antwoord:</b> een bestelbus met emissieklasse 5 mag er vanaf 1 januari 2027 niet meer in. Een bus met emissieklasse 6 die vóór 2025 op kenteken is gezet, mag er tot 1 januari 2029 in. Een elektrische bus mag altijd.</p>
<h2>De regels op een rij</h2><ul><li>Emissieklasse 4 of lager: geen toegang.</li><li>Emissieklasse 5: toegang tot 1 januari 2027.</li><li>Emissieklasse 6, eerste toelating vóór 1 januari 2025: toegang tot 1 januari 2029.</li><li>Eerste toelating vanaf 1 januari 2025: alleen uitstootvrij.</li></ul>
<p>Deze regels gelden voor bestelauto's tot en met 3.500 kg. Regels kunnen wijzigen. Controleer je kenteken en route daarom altijd op <a href="https://www.opwegnaarzes.nl/" target="_blank" rel="noopener">opwegnaarzes.nl</a>, de officiële site over de zones.</p>
<h2>Wat verandert er op 1 januari 2027?</h2><ul><li>Emissieklasse 5 mag er zonder ontheffing niet meer in.</li><li>Venlo en Alphen aan den Rijn krijgen een zone. Amersfoort breidt de zone uit.</li><li>In Amsterdam, Den Haag en Utrecht krijg je alleen nog een dagontheffing met minimaal emissieklasse 5.</li><li>De ontheffing voor bestelauto's die je alleen privé gebruikt, loopt door tot 1 januari 2030.</li></ul><p>Bron: <a href="https://www.opwegnaarzes.nl/over-zes/actueel/3372924.aspx" target="_blank" rel="noopener">opwegnaarzes.nl</a>.</p>
<h2>Je Euro 5-bus verkopen of inruilen</h2><p>Kom je met je bus straks de stad niet meer in, dan kun je hem bij ons <a href="/diensten/inkoop-taxatie">laten taxeren</a> of <a href="/inruilen">inruilen op een nieuwere</a>. Voor iemand die nooit in een zone komt, kan zo'n bus nog prima bruikbaar zijn.</p>
<h2>Wat is een zero-emissiezone?</h2><p>Een gebied in een stad waar uiteindelijk alleen nog uitstootvrije bestel- en vrachtauto's mogen rijden. Gemeenten bepalen zelf waar de zone ligt. Rotterdam heeft er ook een. Voor personenauto's gelden deze zones niet.</p>
<h2>Bestaan er ontheffingen?</h2><p>Ja, landelijk en per gemeente. Of jij er een krijgt, hangt af van je voertuig en situatie. Op opwegnaarzes.nl lees je waar je de aanvraag doet.</p>
<h2>Waar let je op als je een bus koopt?</h2><p>Vraag naar de emissieklasse en de datum van eerste toelating. Kom je nooit in een zone, dan kan een oudere diesel nog jaren een goede keuze zijn. Moet je elke dag de binnenstad van Rotterdam in, dan is de emissieklasse juist belangrijk.</p>
<p>Bij onze bussen zetten we de emissieklasse uit het RDW-register erbij, als die bekend is. <a href="/bedrijfswagens">Bekijk de bedrijfswagens</a> of <a href="/zoekopdracht">laat Jimi zoeken</a>.</p></article>${vraagblok(ZESVRAGEN)}`),
});

function stadpagina(s: Stad): Pagina {
  const p = `/auto-inkoop/${s.slug}`;
  const vragen = [
    [`Komen jullie naar ${s.naam} voor een taxatie?`, s.aanHuis ? `Ja, voor een taxatie rijden we graag naar je toe in ${s.naam}. Langskomen in Barendrecht kan ook, op afspraak.` : `Vraag het even na bij Jimi. Een taxatie op afspraak in Barendrecht kan altijd, en met goede foto's kom je online al een heel eind.`],
    [`Hoe ver is het van ${s.naam} naar JG Mobility?`, `Vanaf het centrum is het ongeveer ${s.km} kilometer. Zonder files doe je daar rond de ${s.min} minuten over. Het adres is Arnhemseweg 10a in Barendrecht.`],
  ];
  return {
    pad: p, titel: `Auto verkopen ${s.naam}: gratis taxatie | JG Mobility`, oms: `Je auto verkopen in ${s.naam}? ${s.aanHuis ? "We komen voor een taxatie naar je toe." : `JG Mobility zit op ${s.min} minuten rijden.`} Vul je kenteken in en krijg binnen 24 uur een bod. Gratis en vrijblijvend.`,
    ld: [kruimels([["Auto verkopen", "/diensten/inkoop-taxatie"], [s.naam, p]]), { "@type": "Service", name: `Auto inkoop ${s.naam}`, serviceType: "Auto inkoop en taxatie", url: SITE + p, provider: { "@id": `${SITE}/#organization` }, areaServed: { "@type": "City", name: s.naam } }, vragenLd(vragen)],
    html: schil(`<section class="wrap tweeluik kopblok"><div><h1>Auto verkopen in ${s.naam}</h1><p class="lede">Je hoort binnen 24 uur wat JG Mobility voor je auto biedt. ${s.aanHuis ? `Voor een taxatie komen we graag naar je toe in ${s.naam}.` : `We zitten in Barendrecht, ongeveer ${s.min} minuten rijden.`}</p><ul class="vink">${["Gratis en vrijblijvend", "Alle merken en modellen", "Ook met schade of veel kilometers", "Betaling direct na overdracht"].map((x) => `<li>${icoon("check")}${x}</li>`).join("")}</ul></div><div>${ontwerp.plaatTaxatie}</div></section>
<article class="wrap blok lees"><h2>${s.kop}</h2><p>${s.tekst}</p><p>Lees ook <a href="/diensten/inkoop-taxatie">hoe we de prijs bepalen en wat je nodig hebt</a>, bekijk <a href="/consignatie">hoe consignatie werkt</a> of <a href="/inruilen">vraag een inruilvoorstel aan</a>.</p></article>
${vraagblok(vragen)}<section class="wrap blok lees"><h2>Ook in de buurt</h2><p>${steden.filter((x) => x !== s).map((x) => `<a href="/auto-inkoop/${x.slug}">${x.naam}</a>`).join(", ")}</p></section>`),
  };
}

function blogpagina(b: BlogPost): Pagina {
  const p = `/blog/${b.slug}`, ander = blogPosts.filter((x) => x !== b).slice(0, 3);
  return {
    pad: p, titel: b.title.includes("JG Mobility") ? netjes(b.title) : `${netjes(b.title)} | JG Mobility`, oms: netjes(b.excerpt), soort: "article",
    ld: [kruimels([["Blog", "/blog"], [netjes(b.title), p]]), { "@type": "BlogPosting", headline: netjes(b.title), description: netjes(b.excerpt), datePublished: b.date, inLanguage: "nl-NL", mainEntityOfPage: SITE + p, image: `${SITE}/site/img/bus.webp`, author: { "@id": `${SITE}/#organization` }, publisher: { "@id": `${SITE}/#organization` } }],
    html: schil(`<article class="wrap kopblok lees"><h1>${t(b.title)}</h1><p>${formatDate(b.date)}, ${b.readTime} minuten lezen</p><p><b>${t(b.excerpt)}</b></p>
${b.sections.map((s) => `${s.heading ? `<h2>${t(s.heading)}</h2>` : ""}<p>${t(s.body)}</p>${s.list ? `<ul>${s.list.map((l) => `<li>${t(l)}</li>`).join("")}</ul>` : ""}${s.links ? `<p>${s.links.map((l) => `<a href="${l.href}">${t(l.label)}</a>`).join("<br>")}</p>` : ""}`).join("")}
<h2>Lees ook</h2><ul>${ander.map((x) => `<li><a href="/blog/${x.slug}">${t(x.title)}</a></li>`).join("")}</ul></article>`),
  };
}
const blog = (): Pagina => ({
  pad: "/blog", titel: "Blog over bedrijfswagens, occasions en auto verkopen | JG Mobility", oms: "Praktische uitleg over een bedrijfswagen of occasion kopen, inruilen, financial lease, taxatie en consignatie. Van JG Mobility in Barendrecht.", ld: [kruimels([["Blog", "/blog"]])],
  html: schil(`<article class="wrap kopblok lees"><h1>Blog</h1><p>Uitleg over kopen, verkopen, leasen en inruilen.</p>${blogPosts.map((b) => `<h2><a href="/blog/${b.slug}">${t(b.title)}</a></h2><p>${t(b.excerpt)}</p>`).join("")}</article>`),
});

async function autoPagina(a: Auto, autos: Auto[]): Promise<Pagina> {
  const r = a.verkocht ? {} : await rdw(a.kenteken), n = naam(a);
  const prijs = a.verkocht ? "" : `, € ${a.prijs.toLocaleString("nl-NL")}${a.prijsExclBtw ? " incl. btw" : ""}`;
  return {
    pad: autopad(a), titel: `${n} uit ${a.bouwjaar} ${a.verkocht ? "(verkocht)" : "te koop"} | JG Mobility`,
    oms: `${n} uit ${a.bouwjaar}, ${a.km.toLocaleString("nl-NL")} km, ${a.brandstof.toLowerCase()}, ${a.transmissie.toLowerCase()}${prijs}. ${a.verkocht ? "Verkocht door JG Mobility. Jimi zoekt graag zoiets voor je." : "Te zien bij JG Mobility in Barendrecht. Inruil mogelijk."}`,
    beeld: a.fotos?.[0] && new URL(a.fotos[0], SITE).href, ld: [kruimels([["Aanbod", "/aanbod"], [n, autopad(a)]]), autoLd(a, r)],
    html: vul(ontwerp.autoschil, { BODY: autopagina(a, autos, r) }),
  };
}

const vast = ontwerp.paginas as Record<string, { titel: string; oms: string; html: string }>;
/** Alle adressen van de site, zonder de auto's. */
export const paden = [...Object.keys(vast), "/bedrijfswagens", "/bedrijfswagens/zero-emissiezones", ...modellen.map((m) => `/bedrijfswagens/${m.slug}`), "/personenautos", "/blog", ...blogPosts.map((b) => `/blog/${b.slug}`), ...steden.map((s) => `/auto-inkoop/${s.slug}`)];

/** Zoekt de pagina bij een adres. Een oud adres met een nummer geeft het nieuwe adres terug als tekst. */
export async function vind(p: string, autos: Auto[]): Promise<Pagina | string | null> {
  if (Object.hasOwn(vast, p)) {
    const v = vast[p], naamKruimel = v.titel.split(/[:|]/)[0].trim();
    const extra = p === "/faq" ? [vragenLd(ontwerp.vragen)] : p === "/consignatie" ? [vragenLd(ontwerp.consignatieVragen)] : p === "/diensten/inkoop-taxatie" ? [vragenLd(ontwerp.taxatieVragen)] : p === "/aanbod" ? [lijstLd(teKoop(autos))] : [];
    return { pad: p, ...v, ld: [...(p === "/" ? [] : [kruimels([[naamKruimel, p]])]), ...extra] };
  }
  if (p === "/bedrijfswagens") return bedrijfswagens(autos);
  if (p === "/bedrijfswagens/zero-emissiezones") return ZES();
  if (p === "/personenautos") return personenautos(autos);
  if (p === "/blog") return blog();
  const [, map, slug, rest] = p.split("/");
  if (rest !== undefined) return null;
  if (map === "bedrijfswagens") { const m = modellen.find((x) => x.slug === slug); return m ? model(m, autos) : null; }
  if (map === "auto-inkoop") { const s = steden.find((x) => x.slug === slug); return s ? stadpagina(s) : null; }
  if (map === "blog") { const b = blogPosts.find((x) => x.slug === slug); return b ? blogpagina(b) : null; }
  if (map === "aanbod") {
    const a = autos.find((x) => x.slug === slug);
    if (a) return autoPagina(a, autos);
    const opNummer = autos.find((x) => String(x.id) === slug);
    return opNummer ? (opNummer.slug ? autopad(opNummer) : autoPagina(opNummer, autos)) : null;
  }
  return null;
}

const nietGevonden: Pagina = {
  pad: "/", status: 404, titel: "Pagina niet gevonden | JG Mobility", oms: "Deze pagina bestaat niet meer.",
  html: schil(`<section class="kopblok wrap"><h1>Deze pagina bestaat niet meer</h1><p class="lede">Misschien is de auto verkocht of het adres veranderd. In het aanbod zie je wat er nu te koop staat.</p>${knop("Bekijk het aanbod", "/aanbod")}</section>`),
};

export async function antwoord(p: string, autos: Auto[]): Promise<Response> {
  const gevonden = await vind(p, autos);
  if (typeof gevonden === "string") return new Response(null, { status: 308, headers: { Location: gevonden } });
  const pagina = gevonden ?? nietGevonden;
  return new Response(maak({ ...pagina, html: vul(pagina.html, voorraad(autos)) }), { status: pagina.status ?? 200, headers: { "Content-Type": "text/html; charset=utf-8" } });
}
