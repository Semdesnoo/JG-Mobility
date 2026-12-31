/**
 * Plaatsen met een eigen pagina: alleen dichtbij, en alleen als er iets eigens te melden is.
 * Google ziet reeksen bijna gelijke stadspagina's als spam (doorway pages). Voeg er dus geen toe
 * zonder eigen tekst. De vorige 20 verwijzen in next.config.ts door naar de taxatiepagina.
 *
 * Afstand en rijtijd: OSRM, van het centrum naar Arnhemseweg 10a, zonder files. Gemeten op 31-12-2026.
 */
export type Stad = { naam: string; slug: string; km: number; min: number; aanHuis: boolean; kop: string; tekst: string };

export const steden: Stad[] = [
  { naam: "Rotterdam", slug: "rotterdam", km: 9, min: 15, aanHuis: true, kop: "Een dieselbus verkopen in Rotterdam",
    tekst: "Rotterdam heeft een zero-emissiezone. Vanaf 1 januari 2027 mag een bestelbus met emissieklasse 5 daar niet meer in zonder ontheffing. Rijd je voor je werk in de stad en moet je bus daarom weg, dan kun je hem bij ons verkopen of inruilen. Voor personenauto's geldt deze zone niet." },
  { naam: "Ridderkerk", slug: "ridderkerk", km: 9, min: 12, aanHuis: true, kop: "Vanuit Ridderkerk ben je er zo",
    tekst: "Ridderkerk ligt van alle plaatsen op deze site het dichtst bij in rijtijd. Handig als je de auto liever zelf laat zien: je maakt een afspraak, Jimi bekijkt hem en je weet meteen waar je aan toe bent." },
  { naam: "Dordrecht", slug: "dordrecht", km: 26, min: 25, aanHuis: true, kop: "Eerst een bod, dan pas rijden",
    tekst: "Vanuit Dordrecht rijd je over de A16 en A15 naar Barendrecht. Je hoeft die rit niet voor niets te maken. Vraag eerst online een bod aan met kilometerstand en foto's. Past het bedrag, dan spreken we af, bij ons of bij jou in Dordrecht." },
  { naam: "Spijkenisse", slug: "spijkenisse", km: 16, min: 21, aanHuis: true, kop: "Ook voor Hekelingen en de rest van Nissewaard",
    tekst: "Woon je in Spijkenisse of ergens anders in Nissewaard, dan komen we voor een taxatie graag naar je toe. Dat scheelt je een rit als de auto geen APK meer heeft, want zonder geldige APK mag je er niet zomaar de weg mee op." },
  { naam: "Capelle aan den IJssel", slug: "capelle-aan-den-ijssel", km: 20, min: 20, aanHuis: true, kop: "Over de brug of bij jou voor de deur",
    tekst: "Vanuit Capelle rijd je over de A16 en de Van Brienenoordbrug naar Barendrecht. Sta je daar liever niet in de file, dan komt Jimi naar Capelle voor de taxatie." },
  { naam: "Zwijndrecht", slug: "zwijndrecht", km: 19, min: 17, aanHuis: false, kop: "Vanuit Zwijndrecht naar Barendrecht",
    tekst: "Je rijdt over de A16 en A15 en bent er buiten de spits in ongeveer een kwartier. Neem bij de afspraak alle sleutels, het onderhoudsboekje en het kentekenbewijs mee, dan kunnen we de verkoop in één keer afronden." },
  { naam: "Hendrik-Ido-Ambacht", slug: "hendrik-ido-ambacht", km: 17, min: 17, aanHuis: false, kop: "Twijfel je tussen verkopen en laten verkopen?",
    tekst: "Heb je haast, dan is een direct bod het makkelijkst. Kun je wachten, dan kan consignatie meer opleveren: je blijft gewoon in Hendrik-Ido-Ambacht in je auto rijden terwijl wij een koper zoeken. Jimi rekent beide mogelijkheden met je door." },
];
