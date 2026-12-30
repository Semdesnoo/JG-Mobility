import { getAutos } from "@/lib/autos-db";
import { antwoord, paden } from "@/lib/site/inhoud";
import { pad as autopad } from "@/lib/site/render";

/** Alle pagina's van de site. Een wijziging in het dashboard ververst ze meteen via de tag "autos". */
export const revalidate = 300;

export async function generateStaticParams() {
  const autos = await getAutos();
  return [...paden, ...autos.map(autopad)].map((p) => ({ pad: p.split("/").filter(Boolean) }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ pad?: string[] }> }) {
  const { pad = [] } = await params;
  return antwoord(`/${pad.join("/")}`, await getAutos());
}
