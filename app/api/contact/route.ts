import { NextRequest, NextResponse, after } from "next/server";
import { Resend } from "resend";
import { put } from "@vercel/blob";
import sql from "@/lib/db";
import { stuurBevestigingsmail, veilig } from "@/lib/bevestigingsmail";

const TO_EMAIL = "info@jgmobility.nl";

/**
 * Drie formulieren komen hier binnen: het contactformulier, de afspraakplanner en de
 * consignatie-aanvraag. Alle drie sturen de klant sinds kort ook zelf een korte
 * ontvangstbevestiging — dezelfde mail voor de hele site, zie lib/bevestigingsmail.ts.
 *
 * Die bevestiging gaat met `after()` de deur uit: ná het antwoord aan de browser, dus de
 * klant wacht er niet op, en mislukt hij dan is dat een regel in het log en niet een
 * foutmelding op een formulier dat gewoon goed is aangekomen.
 */

// Hier stond een helper die public/mail-header.png als data-URL in de mail-HTML bakte.
// Niemand gebruikte hem — onze mails hebben een kop van platte tekst op navy, juist omdat
// Gmail en Outlook afbeeldingen standaard blokkeren. Zie lib/bevestigingsmail.ts.

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  // .trim() verwijdert onzichtbare tekens (zoals een BOM, U+FEFF) die per ongeluk
  // mee gekopieerd kunnen zijn bij het plakken van de key in Vercel — anders crasht
  // Resend op het opbouwen van de Authorization-header.
  const resend = new Resend((process.env.RESEND_API_KEY ?? "").trim());
  const contentType = req.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    const body = await req.json();

    // Afspraakformulier
    if (body.type === "appointment") {
      // `voertuig` komt mee als de planner op de pagina van een auto staat ("Plan een
      // bezichtiging"); op de contactpagina is hij er niet en blijft de regel weg.
      const { email, telefoon, datum, tijd, voertuig } = body;
      const { error: afspraakError } = await resend.emails.send({
        from: "JG Mobility Website <noreply@jgmobility.nl>",
        to: TO_EMAIL,
        replyTo: email,
        subject: `Nieuwe afspraak: ${datum} om ${tijd}${voertuig ? ` — ${voertuig}` : ""}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0;">
            <div style="background: #001337; padding: 24px; text-align: center;">
              <h1 style="color: #ffffff; font-family: Georgia, serif; margin: 0;">JG Mobility</h1>
              <p style="color: rgba(255,255,255,0.6); font-size: 12px; margin: 8px 0 0;">Nieuwe afspraakverzoek</p>
            </div>
            <div style="padding: 32px; background: #f8f8f8;">
              <table style="width: 100%; border-collapse: collapse;">
                <tr><td style="padding: 8px 0; font-size: 13px; color: #666; width: 120px;">Datum:</td><td style="padding: 8px 0; font-size: 13px; color: #001337; font-weight: bold;">${datum}</td></tr>
                <tr><td style="padding: 8px 0; font-size: 13px; color: #666;">Tijd:</td><td style="padding: 8px 0; font-size: 13px; color: #001337; font-weight: bold;">${tijd}</td></tr>
                ${voertuig ? `<tr><td style="padding: 8px 0; font-size: 13px; color: #666;">Voertuig:</td><td style="padding: 8px 0; font-size: 13px; color: #001337; font-weight: bold;">${veilig(String(voertuig))}</td></tr>` : ""}
                <tr><td style="padding: 8px 0; font-size: 13px; color: #666;">E-mail:</td><td style="padding: 8px 0; font-size: 13px; color: #001337;"><a href="mailto:${email}">${email}</a></td></tr>
                ${telefoon ? `<tr><td style="padding: 8px 0; font-size: 13px; color: #666;">Telefoon:</td><td style="padding: 8px 0; font-size: 13px; color: #001337;">${telefoon}</td></tr>` : ""}
              </table>
            </div>
          </div>
        `,
      });
      if (afspraakError) {
        console.error("Resend fout (afspraak):", afspraakError);
        return NextResponse.json({ ok: false, error: afspraakError.message }, { status: 500 });
      }

      // De afspraak staat nog niet vast: Jimi belt of mailt hem na. Dat staat ook met
      // zoveel woorden in de bevestiging, anders komt er iemand op een tijd die niet kan.
      after(() =>
        stuurBevestigingsmail({
          naar: String(email ?? ""),
          titel: "Afspraakverzoek ontvangen",
          onderwerp: "We hebben je afspraakverzoek ontvangen",
          regels: [
            { label: "Datum", waarde: String(datum ?? "") },
            { label: "Tijd", waarde: String(tijd ?? "") },
            { label: "Voertuig", waarde: String(voertuig ?? "") },
            { label: "Telefoon", waarde: String(telefoon ?? "") },
          ],
          slot: "We bevestigen dit moment zo snel mogelijk. Komt het onverwacht niet uit, dan stellen we meteen een alternatief voor.",
        })
      );
      return NextResponse.json({ ok: true });
    }

    // Contactformulier
    const { naam, email, telefoon, bericht } = body;

    const { error: contactError } = await resend.emails.send({
      from: "JG Mobility Website <noreply@jgmobility.nl>",
      to: TO_EMAIL,
      replyTo: email,
      subject: `Nieuw contactbericht van ${naam}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0;">
          <div style="background: #001337; padding: 24px; text-align: center;">
            <h1 style="color: #ffffff; font-family: Georgia, serif; margin: 0;">JG Mobility</h1>
            <p style="color: rgba(255,255,255,0.6); font-size: 12px; margin: 8px 0 0;">Nieuw contactbericht</p>
          </div>
          <div style="padding: 32px; background: #f8f8f8;">
            <table style="width: 100%; border-collapse: collapse;">
              <tr><td style="padding: 8px 0; font-size: 13px; color: #666; width: 120px;">Naam:</td><td style="padding: 8px 0; font-size: 13px; color: #001337; font-weight: bold;">${naam}</td></tr>
              <tr><td style="padding: 8px 0; font-size: 13px; color: #666;">E-mail:</td><td style="padding: 8px 0; font-size: 13px; color: #001337;"><a href="mailto:${email}">${email}</a></td></tr>
              ${telefoon ? `<tr><td style="padding: 8px 0; font-size: 13px; color: #666;">Telefoon:</td><td style="padding: 8px 0; font-size: 13px; color: #001337;">${telefoon}</td></tr>` : ""}
            </table>
            <div style="margin-top: 24px; padding: 16px; background: white; border-left: 3px solid #ffffff; border-radius: 0;">
              <p style="font-size: 13px; color: #001337; margin: 0; white-space: pre-wrap;">${bericht}</p>
            </div>
          </div>
        </div>
      `,
    });

    if (contactError) {
      console.error("Resend fout (contact):", contactError);
      return NextResponse.json({ ok: false, error: contactError.message }, { status: 500 });
    }

    after(() =>
      stuurBevestigingsmail({
        naar: String(email ?? ""),
        titel: "Bericht ontvangen",
        onderwerp: "We hebben je bericht ontvangen",
        regels: [
          { label: "Naam", waarde: String(naam ?? "") },
          { label: "Telefoon", waarde: String(telefoon ?? "") },
          { label: "Je bericht", waarde: String(bericht ?? "") },
        ],
      })
    );

    return NextResponse.json({ ok: true });
  }

  // Consignatieformulier (multipart/form-data)
  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ ok: false, error: "Formulier te groot (foto's verkleinen)" }, { status: 413 });
  }

  const veld = (naam: string, max = 160) => {
    const waarde = formData.get(naam);
    return typeof waarde === "string" ? waarde.trim().slice(0, max) : "";
  };
  const naam = veld("naam");
  const email = veld("email");
  const telefoon = veld("telefoon", 40);
  const merk = veld("merk");
  const model = veld("model");
  const bouwjaar = veld("bouwjaar", 10);
  // Alleen cijfers: "85.000" zou anders als 85 worden gelezen.
  const km = veld("km", 20).replace(/\D/g, "");
  const vraagprijs = veld("vraagprijs", 20).replace(/\D/g, "");
  const opmerking = veld("opmerking", 2000);
  if (!naam || !merk || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ ok: false, error: "Vul je naam, een geldig e-mailadres en het merk in." }, { status: 400 });
  }
  const getal = (cijfers: string) => (cijfers ? parseInt(cijfers, 10).toLocaleString("nl-NL") : "");
  const fotos = (formData.getAll("fotos") as File[]).filter(f => f.size > 0);

  const fotoNamen = fotos.filter(f => f.size > 0).map(f => `• ${veilig(f.name)} (${(f.size / 1024).toFixed(0)} KB)`).join("<br/>");

  const mailHtml = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0;">
      <div style="background: #001337; padding: 24px; text-align: center;">
        <h1 style="color: #ffffff; font-family: Georgia, serif; margin: 0;">JG Mobility</h1>
        <p style="color: rgba(255,255,255,0.6); font-size: 12px; margin: 8px 0 0;">Nieuwe consignatie-aanvraag</p>
      </div>
      <div style="padding: 32px; background: #f8f8f8;">
        <h2 style="color: #001337; font-family: Georgia, serif; font-size: 18px; margin: 0 0 16px;">Aanbieder</h2>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px;">
          <tr><td style="padding: 6px 0; font-size: 13px; color: #666; width: 120px;">Naam:</td><td style="padding: 6px 0; font-size: 13px; color: #001337; font-weight: bold;">${veilig(naam)}</td></tr>
          <tr><td style="padding: 6px 0; font-size: 13px; color: #666;">E-mail:</td><td style="padding: 6px 0; font-size: 13px; color: #001337;"><a href="mailto:${veilig(email)}">${veilig(email)}</a></td></tr>
          ${telefoon ? `<tr><td style="padding: 6px 0; font-size: 13px; color: #666;">Telefoon:</td><td style="padding: 6px 0; font-size: 13px; color: #001337;">${veilig(telefoon)}</td></tr>` : ""}
        </table>
        <h2 style="color: #001337; font-family: Georgia, serif; font-size: 18px; margin: 0 0 16px;">Auto</h2>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px;">
          <tr><td style="padding: 6px 0; font-size: 13px; color: #666; width: 120px;">Merk & Model:</td><td style="padding: 6px 0; font-size: 13px; color: #001337; font-weight: bold;">${veilig(`${merk} ${model}`)}</td></tr>
          <tr><td style="padding: 6px 0; font-size: 13px; color: #666;">Bouwjaar:</td><td style="padding: 6px 0; font-size: 13px; color: #001337;">${veilig(bouwjaar)}</td></tr>
          <tr><td style="padding: 6px 0; font-size: 13px; color: #666;">Kilometerstand:</td><td style="padding: 6px 0; font-size: 13px; color: #001337;">${getal(km)} km</td></tr>
          ${vraagprijs ? `<tr><td style="padding: 6px 0; font-size: 13px; color: #666;">Vraagprijs:</td><td style="padding: 6px 0; font-size: 13px; color: #001337;">€ ${getal(vraagprijs)}</td></tr>` : ""}
        </table>
        ${opmerking ? `<div style="padding: 16px; background: white; border-left: 3px solid #001337; border-radius: 0; margin-bottom: 16px;"><p style="font-size: 13px; color: #001337; margin: 0; white-space: pre-wrap;">${veilig(opmerking)}</p></div>` : ""}
        ${fotoNamen ? `<div style="padding: 16px; background: white; border-radius: 0;"><p style="font-size: 12px; color: #666; margin: 0 0 6px;">Bijgevoegde foto's:</p><p style="font-size: 12px; color: #001337; margin: 0;">${fotoNamen}</p></div>` : ""}
      </div>
    </div>
  `;

  // Consignatie-aanvraag: sleutels voor blob-pad en database-rij.
  const now = new Date();
  const id = `cos_${Date.now()}`;
  const datum = now.toLocaleDateString("nl-NL", { timeZone: "Europe/Amsterdam" });
  const tijd = now.toLocaleTimeString("nl-NL", { timeZone: "Europe/Amsterdam", hour: "2-digit", minute: "2-digit" });

  // Foto's naar Vercel Blob uploaden zodat ze in het dashboard te bekijken zijn.
  // Zonder token (bijv. lokaal) of bij een fout valt dit netjes weg: de aanvraag en de
  // mail met bijlagen gaan sowieso door. De publieke blob-URL's zijn dezelfde opslag die
  // het admin-dashboard al gebruikt voor de voorraadfoto's.
  const fotoUrls: string[] = [];
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    for (const foto of fotos) {
      if (fotoUrls.length >= 10) break;
      try {
        // Heette `veilig`; dat is sinds de ontvangstbevestiging de naam van de
        // HTML-ontsnapping die deze route bovenaan importeert.
        const veiligeNaam = (foto.name || "foto").replace(/[^a-zA-Z0-9._-]/g, "_");
        const blob = await put(`consignatie/${id}/${veiligeNaam}`, foto, {
          access: "public",
          addRandomSuffix: true,
        });
        fotoUrls.push(blob.url);
      } catch {
        // upload van deze foto mislukt — sla over, de rest gaat door
      }
    }
  }

  // Eerst vastleggen: staat hij in het dashboard, dan is de aanvraag niet meer kwijt te raken.
  let opgeslagen = false;
  try {
    await sql`ALTER TABLE cosignaties ADD COLUMN IF NOT EXISTS fotos JSONB DEFAULT '[]'`.catch(() => null);
    await sql`
      INSERT INTO cosignaties (id, datum, tijd, naam, email, telefoon, merk, model, bouwjaar, km, vraagprijs, opmerking, aantal_fotos, fotos)
      VALUES (${id}, ${datum}, ${tijd}, ${naam}, ${email}, ${telefoon}, ${merk}, ${model}, ${bouwjaar}, ${km}, ${vraagprijs}, ${opmerking}, ${fotos.length}, ${JSON.stringify(fotoUrls)}::jsonb)
    `;
    opgeslagen = true;
  } catch (e) {
    console.error("Consignatie-aanvraag niet opgeslagen:", e);
  }

  // De bijlagen klaarmaken voor het antwoord: daarna is het verzoek afgerond.
  const bijlagen: { filename: string; content: string }[] = [];
  let totaal = 0;
  for (const foto of fotos) {
    if (totaal + foto.size > 3.5 * 1024 * 1024) break;
    totaal += foto.size;
    bijlagen.push({ filename: foto.name, content: Buffer.from(await foto.arrayBuffer()).toString("base64") });
  }

  const stuurHoofdmail = async () => {
    const { error } = await resend.emails.send({
      from: "JG Mobility Website <noreply@jgmobility.nl>",
      to: TO_EMAIL,
      replyTo: email,
      subject: `${opgeslagen ? "" : "NIET IN DASHBOARD, zelf invoeren: "}Nieuwe consignatie-aanvraag: ${merk} ${model} (${bouwjaar})`,
      html: mailHtml,
    });
    if (error) console.error("Resend fout (consignatie):", error);
    return !error;
  };

  const stuurFotomail = async () => {
    if (!bijlagen.length) return;
    const { error } = await resend.emails.send({
      from: "JG Mobility Website <noreply@jgmobility.nl>",
      to: TO_EMAIL,
      replyTo: email,
      subject: `Foto's bij consignatie: ${merk} ${model} (${naam})`,
      html: `<p style="font-family:Arial;font-size:13px;color:#001337">Foto's van de ${veilig(`${merk} ${model}`)} van ${veilig(naam)}.</p>`,
      attachments: bijlagen,
    });
    if (error) console.error("Fotomail bij consignatie mislukt:", error);
  };

  // Alleen als het dashboard hem niet heeft, hangt alles af van deze mail.
  if (!opgeslagen && !(await stuurHoofdmail())) {
    return NextResponse.json({ ok: false, error: "Het versturen lukte niet. Probeer het nog eens." }, { status: 500 });
  }

  after(async () => {
    // De klant eerst; een fout in de ene mail houdt de andere niet tegen.
    await stuurBevestigingsmail({
      naar: email,
      titel: "Consignatie-aanvraag ontvangen",
      onderwerp: "We hebben je consignatie-aanvraag ontvangen",
      regels: [
        { label: "Naam", waarde: naam },
        { label: "Auto", waarde: [merk, model, bouwjaar].filter(Boolean).join(" ") },
        { label: "Kilometerstand", waarde: km ? `${getal(km)} km` : "" },
        { label: "Vraagprijs", waarde: vraagprijs ? `€ ${getal(vraagprijs)}` : "" },
        { label: "Opmerking", waarde: opmerking },
        { label: "Foto's", waarde: fotos.length ? `${fotos.length} meegestuurd` : "" },
        { label: "Telefoon", waarde: telefoon },
      ],
      slot: "We bekijken je auto en komen bij je terug met wat we ervoor denken te kunnen vragen en hoe we hem in consignatie nemen.",
    });
    if (opgeslagen) await stuurHoofdmail().catch((e) => console.error("Consignatiemail mislukt:", e));
    await stuurFotomail().catch((e) => console.error("Fotomail bij consignatie mislukt:", e));
  });

  return NextResponse.json({ ok: true });
}
