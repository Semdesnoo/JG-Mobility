/** Draaien met: npx tsx lib/site/site.check.ts */
import assert from "node:assert/strict";
import type { Auto } from "../autos";
import { apkTekst, apkTot, autoTekst, esc, koopkaart, modelnaam, netjes } from "./render";
import { vind } from "./inhoud";

// APK: de RDW gaat voor, en een verlopen APK wordt een nieuwe.
assert.deepEqual(["20261212", "12-2026", "15-01-2027", "Onbekend", ""].map(apkTot), ["20261212", "20261231", "20270115", "", ""]);
assert.equal(apkTekst("20261212", "12-2026", "20261230"), "Nieuw bij aankoop");
assert.equal(apkTekst("20261230", "", "20261230"), "30-12-2026"); // op de laatste dag nog geldig
assert.equal(apkTekst(undefined, "12-2026", "20261230"), "12-2026");
assert.equal(apkTekst(undefined, "Onbekend", "20261230"), "");

const auto = { id: 999, slug: "test", merk: "Ford", model: "FORD TRANSIT CUSTOM", bouwjaar: 2019, km: 1000, prijs: 24140, prijsExclBtw: true, btw: "BTW-auto", brandstof: "Diesel", transmissie: "Automatisch", vermogen: "170 pk", bodytype: "Bestelauto",
  omschrijving: "Nette bus \u2014 <b>zuinig</b>. De APK is geldig tot morgen. Met garantie.", opties: [], fotos: [] } as unknown as Auto;
assert.equal(modelnaam(auto), "Transit Custom");
assert.deepEqual(autoTekst(auto), ["Nette bus, <b>zuinig</b>."]);
assert.ok(koopkaart(auto).includes("€ 19.950") && koopkaart(auto).includes("excl. btw"));
assert.ok(!koopkaart({ ...auto, merk: "<script>" }).includes("<script>"));
assert.equal(netjes("15\u201320% \u2014 echt"), "15 tot 20%, echt");
assert.equal(esc('"<'), "&quot;&lt;");

// Oude adressen met een nummer verwijzen door, onbekende adressen bestaan niet.
async function adressen() {
  assert.equal(await vind("/aanbod/999", [auto]), "/aanbod/test");
  for (const p of ["/bestaat-niet", "/aanbod/x", "/blog/x", "/auto-inkoop/x", "/bedrijfswagens/x/y", "/constructor"]) assert.equal(await vind(p, [auto]), null, p);
}
adressen().then(() => console.log("site: alles goed"));
