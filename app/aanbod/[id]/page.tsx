import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAutos, getAutoBySlug, getAutoById } from "@/lib/autos-db";
import { prijsWeergave, kmTekst } from "@/lib/prijs";
import { bodytypeLabel } from "@/lib/voertuig";
import AutoDetailClient from "./AutoDetailClient";
import GerelateerdeVoertuigen from "./GerelateerdeVoertuigen";
import { gerelateerdeAutos } from "@/lib/gerelateerd";

const siteUrl = "https://www.jgmobility.nl";

// Foto's zijn óf relatieve /public-paden (oudere auto's) óf absolute Blob-URL's (nieuwe auto's).
// Voor OG-image en JSON-LD moeten het altijd absolute URL's zijn — relatieve paden krijgen de
// site-URL ervoor, absolute (http...) blijven ongewijzigd.
const fotoUrl = (f: string) => (f.startsWith("http") ? f : `${siteUrl}${f}`);

export const revalidate = 300; // Hervalideer elke 5 minuten

export async function generateStaticParams() {
  const autos = await getAutos();
  return autos
    .filter((a) => a.slug)
    .map((a) => ({ id: a.slug }));
}

export async function generateMetadata(props: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await props.params;
  const numId = parseInt(id, 10);
  const [bySlug, byId] = await Promise.all([
    getAutoBySlug(id),
    !isNaN(numId) ? getAutoById(numId) : Promise.resolve(undefined),
  ]);
  const auto = bySlug ?? byId;
  if (!auto) return { title: "Voertuig niet gevonden" };

  // Hetzelfde bedrag als op de pagina zelf — bij een bedrijfswagen dus zonder btw,
  // met het achtervoegsel erbij zodat een zoekresultaat niet te goedkoop oogt.
  const prijs = prijsWeergave(auto);
  const prijsTekst = `${prijs.tekst}${prijs.achtervoegsel ? ` ${prijs.achtervoegsel}` : ""}`;
  // Bouwjaar en plaats erin: hier stond alleen merk, model en prijs, terwijl mensen
  // zoeken op "golf 2019 kopen" en op de plaats waar de auto staat. Dat zijn precies de
  // twee dingen die een zoekresultaat van een advertentie onderscheiden.
  const title = `${auto.merk} ${auto.model} ${auto.bouwjaar} kopen in Barendrecht — ${prijsTekst}`;
  const description = `Bekijk deze ${auto.merk} ${auto.model} uit ${auto.bouwjaar} met ${kmTekst(auto.km)} kilometerstand bij JG Mobility in Barendrecht. Prijs: ${prijsTekst}. ${auto.transmissie} | ${auto.brandstof}${auto.apk && auto.apk !== "Onbekend" ? ` | APK ${auto.apk}` : ""}.`;
  const url = `${siteUrl}/aanbod/${auto.slug || auto.id}`;

  return {
    title,
    description,
    keywords: [
      `${auto.merk} ${auto.model} kopen`,
      `${auto.merk} ${auto.model} occasion`,
      `${auto.merk} ${auto.model} Barendrecht`,
      `${auto.merk} ${auto.model} Rotterdam`,
      `${auto.merk} occasion Barendrecht`,
      "occasions Barendrecht",
      "JG Mobility",
    ],
    alternates: { canonical: url },
    openGraph: {
      title: `${title} | JG Mobility`,
      description,
      url,
      type: "website",
      images: auto.fotos?.[0]
        ? [{ url: fotoUrl(auto.fotos[0]), alt: `${auto.merk} ${auto.model}` }]
        : undefined,
    },
  };
}

export default async function AutoDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  // Fetch auto + full list in parallel (both are cached after first hit)
  const numId = parseInt(id, 10);
  const [autoBySlug, autoById, autos] = await Promise.all([
    getAutoBySlug(id),
    !isNaN(numId) ? getAutoById(numId) : Promise.resolve(undefined),
    getAutos(),
  ]);

  const auto = autoBySlug ?? autoById;
  if (!auto) notFound();

  // De volledige lijst is hier toch al binnen, dus het kiezen van vergelijkbare auto's
  // kost geen extra database-aanvraag.
  const gerelateerd = gerelateerdeAutos(auto, autos, 3);

  const autoUrl = `${siteUrl}/aanbod/${auto.slug || auto.id}`;
  const getoondeP = prijsWeergave(auto);
  // Het aantal deuren komt als tekst uit de RDW-opzoeking ("5") en is vaak leeg. Google
  // wil er een getal zien, dus laten we het liever weg dan er "" in te zetten.
  const deuren = Number(auto.aantalDeuren);
  const heeftDeuren = Number.isFinite(deuren) && deuren > 0;
  const carSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Car",
        "@id": `${autoUrl}#vehicle`,
        name: `${auto.merk} ${auto.model}`,
        description: auto.omschrijving,
        brand: { "@type": "Brand", name: auto.merk },
        model: auto.model,
        vehicleModelDate: String(auto.bouwjaar),
        itemCondition: "https://schema.org/UsedCondition",
        ...(auto.km > 0 ? { mileageFromOdometer: { "@type": "QuantitativeValue", value: auto.km, unitCode: "KMT" } } : {}),
        fuelType: auto.brandstof,
        // Dezelfde brandstof nog een keer, nu als motorspecificatie: Google leest die
        // bij een Car-vermelding uit `vehicleEngine` en niet uit het losse `fuelType`.
        vehicleEngine: { "@type": "EngineSpecification", fuelType: auto.brandstof },
        vehicleTransmission: auto.transmissie,
        // Het label dat ook op de pagina staat — bij een bestelbus dus "Bedrijfswagen"
        // en geen RDW-term als "Gesloten opbouw".
        bodyType: bodytypeLabel(auto),
        ...(heeftDeuren ? { numberOfDoors: deuren } : {}),
        color: auto.kleurExterieur || auto.kleur,
        // Demo-auto zonder prijs: geen Offer met €0 naar Google sturen.
        ...(getoondeP.bedrag > 0 ? { offers: {
          "@type": "Offer",
          // Google wil het bedrag zien dat ook op de pagina staat. Bij een bedrijfswagen
          // is dat het bedrag zonder btw — vandaar de priceSpecification eronder, die
          // erbij vertelt of de btw er al in zit.
          price: getoondeP.bedrag,
          priceCurrency: "EUR",
          priceSpecification: {
            "@type": "UnitPriceSpecification",
            price: getoondeP.bedrag,
            priceCurrency: "EUR",
            valueAddedTaxIncluded: !auto.prijsExclBtw,
          },
          availability: auto.verkocht
            ? "https://schema.org/SoldOut"
            : "https://schema.org/InStock",
          seller: { "@id": `${siteUrl}/#organization` },
          url: autoUrl,
        } } : {}),
        image: auto.fotos?.map(fotoUrl) ?? [],
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${autoUrl}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
          { "@type": "ListItem", position: 2, name: "Aanbod", item: `${siteUrl}/aanbod` },
          { "@type": "ListItem", position: 3, name: `${auto.merk} ${auto.model}`, item: autoUrl },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(carSchema) }}
      />
      <AutoDetailClient
        auto={auto}
        autoUrl={autoUrl}
        // Als kant-en-klare JSX doorgegeven in plaats van als lijst auto's: zo blijven de
        // omschrijvingen en optielijsten van die drie auto's op de server.
        gerelateerd={<GerelateerdeVoertuigen autos={gerelateerd} />}
      />
    </>
  );
}
