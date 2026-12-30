/** Draaien met: npx tsx lib/aanvraag.check.ts */
import assert from "node:assert/strict";
import { maakAanvraag, watOntbreekt, mailOnderwerp, mailVoorJimi, autoVanKlant } from "./aanvraag";

const id = "3f2b1c4d-0000-4000-8000-123456789abc";
const basis = { id, soort: "taxatie", voertuig: { merk: "Seat", model: "Leon", jaar: "2015" }, fotosGekozen: 99,
  regels: [["Kenteken", "hl-574-v"], ["Kilometerstand", "145.000 km"], ["In gedachten", "€ 8.500,-"], ["Bijzonderheden", "<b>Kras</b>\nlinks"], ["Naam", "Jan"], ["Telefoon", "06 12345678"]] };
const a = maakAanvraag(basis)!;
assert.deepEqual([a.kenteken, a.km, a.naam, a.fotosGekozen, autoVanKlant(a), watOntbreekt(a)], ["HL-574-V", "145.000", "Jan", 30, "Seat Leon 2015", ""]);
assert.equal(a.bedrag, "8.500");
assert.equal(mailOnderwerp(a), "Nieuwe taxatieaanvraag van Jan: HL-574-V Seat Leon 2015");

// Elk antwoord van de klant staat in de mail, en nooit als HTML.
const html = mailVoorJimi(a, ["https://x/1.jpg"], "");
for (const [label] of a.regels.slice(0, 4)) assert.ok(html.includes(`>${label}</td>`), label);
assert.ok(html.includes("&lt;b&gt;Kras") && !html.includes("<b>Kras"));
assert.ok(html.includes("tel:+31612345678") && html.includes("wa.me/31612345678") && !/border-radius/.test(html));
const tel = (t: string) => mailVoorJimi(maakAanvraag({ ...basis, regels: [["Telefoon", t]] })!, []).match(/wa\.me\/(\d+)/)![1];
assert.deepEqual(["+31 6 12345678", "0031612345678", "+32 470 123456"].map(tel), ["31612345678", "31612345678", "32470123456"]);

// Onleesbaar of onvolledig komt er niet door.
assert.equal(maakAanvraag({ ...basis, id: "../x" }), null);
assert.equal(maakAanvraag({ ...basis, soort: "toString" }), null);
assert.equal(maakAanvraag(null), null);
const mist = (soort: string, regels: unknown, extra = {}) => watOntbreekt(maakAanvraag({ id, soort, regels, ...extra })!);
const wie = [["Naam", "Jan"], ["Telefoon", "0612345678"]];
assert.match(mist("vraag", [["Naam", "Jan"], ["Telefoon", "06"]]), /telefoonnummer/);
assert.match(mist("vraag", wie), /vraag/);
assert.match(mist("afspraak", [...wie, ["Tijd", "14:00"]]), /dag/);
assert.equal(mist("afspraak", [...wie, ["Tijd", "14:00"]], { dag: "2027-01-07" }), "");
assert.match(mist("inruil", wie), /kenteken/);
assert.match(mist("vraag", [...wie, ["Vraag", "?"], ["E-mail", "a@b"]]), /e-mailadres/);
console.log("aanvraag: alles klopt");
