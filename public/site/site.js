/** "z624hp" -> "Z-624-HP": streepje bij elke wissel tussen letters en cijfers, en vier dezelfde worden twee aan twee. */
function kentekenNetjes(ruw) {
  const s = ruw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  return (s.match(/[A-Z]+|[0-9]+/g) || []).flatMap((g) => (g.length === 4 ? [g.slice(0, 2), g.slice(2)] : [g])).join('-');
}

function berichtTekst(opening, regels) {
  return [opening, '', ...regels.map(([k, v]) => `${k}: ${v}`)].join('\n');
}

/** Past een auto bij alle gekozen filters? Een leeg filter telt niet mee, `tot` is een maximum. */
function autoPast(auto, filters) {
  return filters.every(({ sleutel, waarde, tot }) => !waarde || (tot ? Number(auto[sleutel]) <= Number(waarde) : auto[sleutel] === waarde));
}

/** Minstens 10 cijfers, dus 06-nummers, vaste nummers en +31 of +32 mogen allemaal. */
function telefoonCompleet(nummer) {
  return nummer.replace(/\D/g, '').length >= 10;
}

function emailGoed(adres) {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(adres.trim());
}

/** Zelfde aanpak als lib/foto-verkleinen.ts op de live site: 1600 pixels is ruim genoeg. Lukt het niet, dan gaat het origineel mee. */
async function verkleinFoto(bestand) {
  try {
    const bitmap = await createImageBitmap(bestand);
    const schaal = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    if (schaal === 1 && bestand.size < 900000) return bestand;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * schaal);
    canvas.height = Math.round(bitmap.height * schaal);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise((klaar) => canvas.toBlob(klaar, 'image/jpeg', 0.82));
    if (!blob || blob.size >= bestand.size) return bestand;
    return new File([blob], `${bestand.name.replace(/\.[^.]+$/, '')}.jpg`, { type: 'image/jpeg' });
  } catch { return bestand; }
}

/** Zelfde regels als de planner op de live site: van morgen tot 60 dagen vooruit, niet op zondag. */
function dagVrij(dag, vandaag) {
  const plus = (n) => new Date(vandaag.getFullYear(), vandaag.getMonth(), vandaag.getDate() + n);
  return dag >= plus(1) && dag <= plus(60) && dag.getDay() !== 0;
}

if (typeof module !== 'undefined') module.exports = { kentekenNetjes, berichtTekst, dagVrij, autoPast, telefoonCompleet, emailGoed };

if (typeof document !== 'undefined') {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const rustig = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const query = new URLSearchParams(location.search);
  const WA = 'https://wa.me/31621331374?text=';
  // Zelfde server als de huidige site. Die zet de aanvraag in het dashboard en mailt Jimi.
  const API = '/api/aanvraag';

  // Kop: doorzichtig bovenaan de hero, weg bij omlaag scrollen, terug bij omhoog.
  const bar = $('.bar');
  new IntersectionObserver(([e]) => bar.classList.toggle('vast', !e.isIntersecting)).observe($('#wacht'));
  let vorige = 0, wacht = false;
  addEventListener('scroll', () => {
    if (wacht) return;
    wacht = true;
    requestAnimationFrame(() => {
      const y = scrollY;
      if (Math.abs(y - vorige) > 6) {
        bar.classList.toggle('weg', y > vorige && y > 140);
        vorige = y;
      }
      wacht = false;
    });
  }, { passive: true });

  // Op een telefoon is er geen hover: laat de animatie eerst zien en ga dan pas naar het aanbod.
  const wisser = $('.wisser');
  wisser.addEventListener('click', (e) => {
    if (rustig || matchMedia('(hover:hover)').matches || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    wisser.classList.add('aan');
    setTimeout(() => { location.href = wisser.href; }, 380);
  });
  addEventListener('pageshow', () => wisser.classList.remove('aan'));

  // Na een tik of klik geen focusrand, na Tab of een pijltjestoets wel.
  const tik = document.documentElement.classList;
  addEventListener('pointerdown', () => tik.add('tik'), true);
  addEventListener('keydown', (e) => { if (e.key === 'Tab' || e.key.startsWith('Arrow')) tik.remove('tik'); }, true);
  // Een gesloten venster geeft de focus terug aan de knop, die dan ingekleurd zou blijven.
  document.addEventListener('close', () => { if (tik.contains('tik')) document.activeElement.blur(); }, true);

  // Vensters (menu, foto's, cookies): de browser regelt focus en Escape zelf.
  document.addEventListener('click', (e) => {
    const open = e.target.closest('[data-open]');
    if (open) {
      $$('dialog[open]').forEach((d) => d.close());
      const venster = $('#' + open.dataset.open);
      // De menuknop kleurt eerst vanaf het klikpunt donker, dan schuift het menu erin.
      if (open.matches('.menuknop') && !rustig) {
        const r = open.getBoundingClientRect();
        open.style.setProperty('--x', `${e.detail ? e.clientX - r.left : r.width / 2}px`);
        open.style.setProperty('--y', `${e.detail ? e.clientY - r.top : r.height / 2}px`);
        open.classList.add('open');
        venster.addEventListener('close', () => open.classList.remove('open'), { once: true });
        setTimeout(() => { if (!venster.open) venster.showModal(); }, 320);
      } else venster.showModal();
      return;
    }
    if (e.target.closest('[data-dicht]')) { e.target.closest('dialog').close(); return; }
    if (e.target.matches('dialog')) {
      const r = e.target.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close();
    }
  });

  // Cookiekeuze: kaart en calculator laden pas na toestemming, en verdwijnen als je die intrekt.
  const JAAR = 365 * 864e5;
  const leesKeuze = () => {
    try {
      const k = JSON.parse(localStorage.getItem('jg-cookies'));
      return k && k.v === 1 && Date.now() - k.op < JAAR ? k : null;
    } catch { return null; }
  };
  const vakken = $$('[data-extern]').map((vak) => [vak, vak.firstElementChild]);
  const pasToe = (extern) => {
    vakken.forEach(([vak, uitleg]) => {
      if (!extern) { vak.replaceChildren(uitleg); return; }
      if ($('iframe', vak)) return;
      const f = document.createElement('iframe');
      Object.assign(f, { src: vak.dataset.extern, title: vak.dataset.titel, loading: 'lazy', referrerPolicy: 'no-referrer-when-downgrade', allowFullscreen: true });
      vak.replaceChildren(f);
    });
    $('[data-externe-inhoud]').checked = extern;
  };
  // Google Analytics staat alleen op de live site en laadt pas na toestemming.
  const ga = document.body.dataset.ga, vinkStat = $('[data-statistiek]');
  const meet = (aan) => {
    if (vinkStat) vinkStat.checked = aan;
    if (!ga) return;
    window[`ga-disable-${ga}`] = !aan;
    if (!aan) {
      document.cookie.split('; ').map((c) => c.split('=')[0]).filter((n) => n.startsWith('_ga')).forEach((n) => ['', `;domain=.${location.hostname.replace(/^www\./, '')}`].forEach((d) => { document.cookie = `${n}=;path=/;max-age=0${d}`; }));
      return;
    }
    if (window.gtag) return;
    window.dataLayer = [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', ga);
    const s = document.createElement('script');
    s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${ga}`;
    document.head.append(s);
  };
  const kies = (extern, stat) => {
    try { localStorage.setItem('jg-cookies', JSON.stringify({ v: 1, op: Date.now(), extern, stat })); } catch { /* prive-venster: keuze geldt voor deze pagina */ }
    pasToe(extern);
    meet(stat);
    $('[data-cookies]').hidden = true;
    $('#cookiekeuze').close();
  };
  const eerder = leesKeuze();
  pasToe(Boolean(eerder && eerder.extern));
  meet(Boolean(eerder && eerder.stat));
  $('[data-cookies]').hidden = Boolean(eerder);
  $$('[data-keuze]').forEach((b) => b.addEventListener('click', () => b.dataset.keuze === 'eigen' ? kies($('[data-externe-inhoud]').checked, Boolean(vinkStat && vinkStat.checked)) : kies(b.dataset.keuze === 'alles', b.dataset.keuze === 'alles')));
  $$('[data-sta-toe]').forEach((b) => b.addEventListener('click', () => kies(true, Boolean(vinkStat && vinkStat.checked))));

  const contour = $('[data-contour]');
  $('.voet').addEventListener('pointermove', (e) => {
    const r = contour.getBoundingClientRect();
    contour.style.setProperty('--x', `${e.clientX - r.left}px`);
    contour.style.setProperty('--y', `${e.clientY - r.top}px`);
  }, { passive: true });

  const podium = $('[data-podium]');
  if (podium) {
    if (!rustig) {
      $$('[data-tel]', podium).forEach((b) => {
        const eind = Number(b.dataset.tel), cijfers = b.dataset.tel.includes('.') ? 1 : 0, t0 = performance.now() + 500;
        const tel = (t) => {
          const p = Math.min(1, Math.max(0, (t - t0) / 1400));
          b.textContent = (eind * (1 - (1 - p) ** 4)).toFixed(cijfers).replace('.', ',');
          if (p < 1) requestAnimationFrame(tel);
        };
        requestAnimationFrame(tel);
      });
    }
    // Vaste balk met prijs en proefrit: tussen het podium en de footer.
    const lijn = $('[data-kooplijn]'), zicht = new Map();
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => zicht.set(e.target, e.isIntersecting));
      const aan = ![...zicht.values()].some(Boolean);
      lijn.classList.toggle('zichtbaar', aan);
      lijn.inert = !aan;
    });
    [podium, $('.voet')].forEach((el) => io.observe(el));
  }

  // Hero-video: telefoon krijgt het staande bestand, en wie rust wil krijgt alleen het beeld.
  const video = $('[data-hero]');
  if (video) {
    const mobiel = innerWidth < 760;
    if (mobiel) video.poster = '/site/img/hero-m.jpg';
    if (!rustig) {
      video.muted = true;
      video.src = mobiel ? '/site/video/hero-m.mp4' : '/site/video/hero.mp4';
      const speel = () => video.paused && video.play().catch(() => {});
      speel();
      // iOS in spaarstand start pas na een aanraking.
      addEventListener('touchstart', speel, { passive: true, once: true });
    }
  }

  $$('[data-tabs]').forEach((t) => {
    const tabs = $$('[role=tab]', t);
    const kies = (tab) => tabs.forEach((x) => {
      const aan = x === tab;
      x.setAttribute('aria-selected', aan);
      x.tabIndex = aan ? 0 : -1;
      $('#' + x.getAttribute('aria-controls')).hidden = !aan;
    });
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => kies(tab));
      tab.addEventListener('keydown', (e) => {
        const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
        if (!d) return;
        e.preventDefault();
        const n = tabs[(i + d + tabs.length) % tabs.length];
        kies(n);
        n.focus();
      });
    });
  });

  // Verkochte auto's schuiven rustig door, eindeloos, en stoppen zodra iemand ze aanraakt.
  $$('[data-strip]').forEach((s) => {
    if (rustig) return;
    const echt = [...s.children];
    echt.forEach((k) => { const c = k.cloneNode(true); c.setAttribute('aria-hidden', 'true'); s.append(c); });
    let stil = false, zicht = false;
    ['pointerenter', 'touchstart'].forEach((e) => s.addEventListener(e, () => { stil = true; }, { passive: true }));
    s.addEventListener('pointerleave', () => { stil = false; });
    s.addEventListener('touchend', () => setTimeout(() => { stil = false; }, 6000), { passive: true });
    new IntersectionObserver(([e]) => { zicht = e.isIntersecting; }).observe(s);
    setInterval(() => {
      if (stil || !zicht || document.hidden) return;
      const lus = s.children[echt.length].offsetLeft - echt[0].offsetLeft;
      if (s.scrollLeft >= lus) s.scrollTo({ left: s.scrollLeft - lus, behavior: 'instant' });
      s.scrollBy({ left: echt[1].offsetLeft - echt[0].offsetLeft, behavior: 'smooth' });
    }, 3500);
  });

  $$('[data-galerij]').forEach((g) => {
    const spoor = $('.spoor', g), fotos = [...spoor.children], mini = $$('.mini button', g), teller = $('.bediening span', g), venster = g.closest('dialog');
    let nu = 0;
    const plek = (i) => fotos[i].offsetLeft - fotos[0].offsetLeft;
    const toon = (i) => spoor.scrollTo({ left: plek((i + fotos.length) % fotos.length), behavior: rustig ? 'instant' : 'smooth' });
    const zet = (i) => {
      nu = i;
      teller.textContent = `${i + 1} / ${fotos.length}`;
      mini.forEach((m, k) => (k === i ? m.setAttribute('aria-current', 'true') : m.removeAttribute('aria-current')));
      if (mini.length) mini[i].parentNode.scrollTo({ left: mini[i].offsetLeft - 150, behavior: rustig ? 'instant' : 'smooth' });
    };
    // Op een breed scherm komt de laatste foto nooit helemaal links, dus telt het einde van de balk als de laatste.
    const lees = () => {
      const x = spoor.scrollLeft, eind = x >= spoor.scrollWidth - spoor.clientWidth - 2;
      const i = eind ? fotos.length - 1 : fotos.reduce((b, _, k) => (Math.abs(plek(k) - x) < Math.abs(plek(b) - x) ? k : b), 0);
      if (i !== nu) zet(i);
    };
    zet(0);
    spoor.addEventListener('scroll', lees, { passive: true });
    $$('[data-stap]', g).forEach((b) => b.addEventListener('click', () => toon(nu + Number(b.dataset.stap))));
    mini.forEach((m, i) => m.addEventListener('click', () => toon(i)));
    (venster || g).addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); toon(nu + d); } });
    if (!venster) return;

    // Groot venster: scrollen bladert, klikken of de knop zoomt in, slepen schuift de vergrote foto.
    $$('[data-foto]').forEach((b) => b.addEventListener('click', () => requestAnimationFrame(() => {
      spoor.scrollTo({ left: Number(b.dataset.foto) * spoor.clientWidth, behavior: 'instant' });
      lees();
    })));
    const knop = $('[data-zoom]', g);
    const zoom = (aan, x = 0.5, y = 0.5) => {
      fotos.forEach((li, i) => li.classList.toggle('zoom', aan && i === nu));
      knop.setAttribute('aria-pressed', aan);
      knop.setAttribute('aria-label', aan ? 'Uitzoomen' : 'Inzoomen');
      const li = fotos[nu];
      if (aan) li.scrollTo({ left: x * li.scrollWidth - li.clientWidth / 2, top: y * li.scrollHeight - li.clientHeight / 2, behavior: 'instant' });
    };
    const groot = () => fotos[nu].classList.contains('zoom');
    let gesleept = false, wacht = 0;
    knop.addEventListener('click', () => zoom(!groot()));
    venster.addEventListener('close', () => zoom(false));
    spoor.addEventListener('scroll', () => { if ($('.zoom', spoor) && !groot()) zoom(false); }, { passive: true });
    spoor.addEventListener('dragstart', (e) => e.preventDefault());
    spoor.addEventListener('pointerdown', () => { gesleept = false; });
    spoor.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || !(e.buttons & 1) || !groot()) return;
      if (Math.abs(e.movementX) + Math.abs(e.movementY) > 1) gesleept = true;
      fotos[nu].scrollBy({ left: -e.movementX, top: -e.movementY, behavior: 'instant' });
    });
    spoor.addEventListener('click', (e) => {
      if (gesleept) return;
      const r = fotos[nu].getBoundingClientRect();
      zoom(!groot(), (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    });
    spoor.addEventListener('wheel', (e) => {
      if (e.ctrlKey) { e.preventDefault(); if (groot() !== e.deltaY < 0) zoom(e.deltaY < 0); return; }
      if (groot() || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      if (e.timeStamp < wacht) return;
      wacht = e.timeStamp + 450;
      toon(Math.min(fotos.length - 1, Math.max(0, nu + Math.sign(e.deltaY))));
    }, { passive: false });
  });

  $$('[data-kenteken]').forEach((k) => k.addEventListener('input', () => {
    // Midden in de tekst typen niet verstoren: alleen opmaken als de cursor achteraan staat.
    if (k.selectionStart === k.value.length) k.value = kentekenNetjes(k.value);
  }));

  // Video met eigen omslag: pas laden en afspelen na een klik.
  $$('[data-reel]').forEach((r) => {
    const v = $('video', r), knop = $('button', r);
    v.controls = false;
    knop.hidden = false;
    knop.addEventListener('click', () => { knop.hidden = true; v.controls = true; v.play().catch(() => {}); v.focus(); });
    v.addEventListener('ended', () => { v.controls = false; v.load(); knop.hidden = false; });
  });

  // Kenteken opzoeken bij de RDW (open data, geen sleutel nodig).
  const rdw = $('[data-rdw]');
  let gevonden = '', voertuig = null;
  if (rdw) {
    const uit = $('[data-rdw-uit]'), start = uit.textContent;
    let beurt = 0, timer;
    const zeg = (vet, tekst) => {
      uit.replaceChildren();
      if (vet) { const b = document.createElement('b'); b.textContent = vet; uit.append(b); }
      uit.append(tekst);
    };
    const zoek = async () => {
      const mijn = ++beurt, k = rdw.value.replace(/[^A-Z0-9]/gi, '').toUpperCase();
      gevonden = ''; voertuig = null;
      if (k.length !== 6) { zeg('', start); return; }
      zeg('', 'Even zoeken bij de RDW...');
      try {
        const haal = async (set) => {
          const r = await fetch(`https://opendata.rdw.nl/resource/${set}.json?kenteken=${k}`, { signal: AbortSignal.timeout(8000) });
          if (!r.ok) throw new Error(r.status);
          return r.json();
        };
        const [[v], brandstof] = await Promise.all([haal('m9d7-ebf2'), haal('8ys7-d773').catch(() => [])]);
        if (mijn !== beurt) return;
        if (!v) { zeg('Niet gevonden', 'Controleer je kenteken. Klopt het, dan kun je gewoon verder.'); return; }
        const klein = (t = '') => t.toLowerCase();
        const naam = (t = '') => (t.length <= 3 ? t : klein(t).replace(/(^|[\s-])[a-z]/g, (c) => c.toUpperCase()));
        const model = (v.handelsbenaming || '').replace(new RegExp(`^${v.merk}\\s+`, 'i'), '');
        gevonden = `${naam(v.merk)} ${model}`.trim();
        const jaar = (v.datum_eerste_toelating || '').slice(0, 4), a = v.vervaldatum_apk;
        const extra = [jaar, klein(v.eerste_kleur), brandstof.map((b) => klein(b.brandstof_omschrijving)).join(' en '),
          a && `APK tot ${a.slice(6, 8)}-${a.slice(4, 6)}-${a.slice(0, 4)}`].filter((x) => x && x !== 'n.v.t.' && x !== 'niet geregistreerd');
        zeg(gevonden, extra.join(', '));
        voertuig = { merk: naam(v.merk), model, jaar };
        if (jaar) gevonden += ` uit ${jaar}`;
        rdw.dispatchEvent(new Event('change', { bubbles: true }));
      } catch {
        if (mijn === beurt) zeg('', 'De RDW reageert nu niet. Je kunt gewoon verder, wij zoeken je auto op.');
      }
    };
    rdw.addEventListener('input', () => { clearTimeout(timer); beurt++; gevonden = ''; voertuig = null; timer = setTimeout(zoek, 450); });
    if (query.get('kenteken')) { rdw.value = kentekenNetjes(query.get('kenteken')); zoek(); }
  }
  const route = $$('input[name=route][type=radio]').find((r) => r.value === query.get('route'));
  if (route) route.checked = true;
  const auto = $$('input[name=auto]').find((r) => r.id === 'auto-' + query.get('auto'));
  if (auto) auto.checked = true;
  $$('[data-autofilter]').forEach((blok) => {
    const velden = $$('[data-filter]', blok), autos = $$('[data-merk]', blok), wis = $('[data-wis]', blok), telling = $('.telling p', blok), meer = $('[data-meer]', blok);
    const EERST = 5;
    let alles = false;
    const filter = () => {
      const filters = velden.map((v) => ({ sleutel: v.dataset.filter, waarde: v.value, tot: 'tot' in v.dataset }));
      const passend = autos.filter((a) => autoPast(a.dataset, filters)), n = passend.length;
      // Een weggefilterde auto mag niet ongemerkt gekozen blijven.
      if (autos.some((a) => !passend.includes(a) && $('input', a).checked)) $('label:not([data-merk]) input[name=auto]', blok).checked = true;
      autos.forEach((a) => { a.hidden = !passend.includes(a) || !(alles || passend.indexOf(a) < EERST || $('input', a).checked); });
      meer.hidden = !passend.some((a) => a.hidden);
      meer.textContent = `Toon alle ${n} auto's`;
      telling.textContent = n ? `${n} ${n === 1 ? 'auto' : "auto's"} gevonden` : "Geen auto's met deze filters";
      wis.hidden = !velden.some((v) => v.value);
    };
    velden.forEach((v) => v.addEventListener('change', filter));
    wis.addEventListener('click', () => { velden.forEach((v) => { v.value = ''; }); filter(); velden[0].focus(); });
    meer.addEventListener('click', () => {
      const eerste = autos.find((a) => a.hidden && autoPast(a.dataset, velden.map((v) => ({ sleutel: v.dataset.filter, waarde: v.value, tot: 'tot' in v.dataset }))));
      alles = true;
      filter();
      $('input', eerste).focus();
    });
    $('.filters', blok).hidden = !velden.length;
    telling.hidden = false;
    filter();
  });
  const model = $('#model');
  if (model && query.get('model')) model.value = query.get('model').slice(0, 60);

  // Agenda: alle maanden staan klaar, je bladert er alleen doorheen. Zo blijft je keuze staan.
  $$('[data-kalender]').forEach((k) => {
    const nu = new Date(), maanden = [], aantal = [];
    const el = (naam, klas, tekst = '') => { const e = document.createElement(naam); e.className = klas; e.textContent = tekst; return e; };
    for (let m = 0; m < 3; m++) {
      const blok = el('div', 'maand');
      const eerste = new Date(nu.getFullYear(), nu.getMonth() + m, 1);
      blok.setAttribute('role', 'group');
      blok.setAttribute('aria-label', eerste.toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' }));
      let vrij = 0;
      for (let d = new Date(eerste); d.getMonth() === eerste.getMonth(); d.setDate(d.getDate() + 1)) {
        const label = el('label', ''), r = document.createElement('input');
        const voluit = d.toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
        Object.assign(r, { type: 'radio', name: 'dag', value: voluit, disabled: !dagVrij(d, nu) });
        r.required = !r.disabled;
        r.dataset.label = 'Dag';
        r.dataset.iso = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
        r.setAttribute('aria-label', voluit);
        if (!r.disabled) vrij++;
        if (d.getDate() === 1) label.style.gridColumnStart = ((d.getDay() + 6) % 7) + 1;
        label.append(r, el('span', '', d.getDate()));
        blok.append(label);
      }
      if (vrij) { maanden.push(blok); aantal.push(vrij); }
    }
    const kop = el('div', 'maandkop'), titel = el('b', ''), knoppen = el('div', ''), week = el('div', 'weekdagen');
    titel.setAttribute('aria-live', 'polite');
    week.setAttribute('aria-hidden', 'true');
    ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'].forEach((w) => week.append(el('span', '', w)));
    let nummer = 0;
    const pijlen = [['Vorige maand', -1, '\u2039'], ['Volgende maand', 1, '\u203a']].map(([naam, stap, teken]) => {
      const b = el('button', '', teken);
      b.type = 'button';
      b.setAttribute('aria-label', naam);
      b.addEventListener('click', () => toon(nummer + stap));
      return b;
    });
    const toon = (n) => {
      nummer = n;
      maanden.forEach((b, i) => { b.hidden = i !== n; });
      titel.textContent = maanden[n].getAttribute('aria-label');
      pijlen[0].disabled = n === 0;
      pijlen[1].disabled = n === maanden.length - 1;
    };
    knoppen.append(...pijlen);
    kop.append(titel, knoppen);
    k.replaceChildren(kop, week, ...maanden);
    // Eind van de maand: begin bij de volgende, terugbladeren kan.
    toon(aantal[0] < 4 ? 1 : 0);
  });

  // Vragen die alleen bij een bepaald soort afspraak horen.
  const soorten = $$('input[name=soort]');
  const perSoort = () => {
    const nu = soorten.find((r) => r.checked).value;
    $$('[data-bij]').forEach((v) => { v.hidden = v.disabled = !v.dataset.bij.split(' ').includes(nu); });
  };
  if (soorten.length) {
    const vraag = soorten.find((r) => r.value === query.get('soort'));
    if (vraag) vraag.checked = true;
    soorten.forEach((r) => r.addEventListener('change', perSoort));
    perSoort();
  }

  const statussen = $$('[data-status]');
  if (statussen.length) {
    const uur = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Amsterdam' }).format());
    statussen.forEach((s) => { s.textContent = uur >= 10 && uur < 21 ? 'Nu bereikbaar, tot 21:00' : 'Weer bereikbaar vanaf 10:00'; });
  }
  $$('[data-kopieer]').forEach((b) => b.addEventListener('click', async () => {
    const eerst = b.textContent;
    try { await navigator.clipboard.writeText(b.dataset.kopieer); b.textContent = 'Adres gekopieerd'; } catch { b.textContent = 'Kopiëren lukte niet'; }
    setTimeout(() => { b.textContent = eerst; }, 2500);
  }));

  // Eén afhandeling voor alle formulieren: controleren, foto's en antwoorden versturen, en pas "binnen" zeggen als de server dat bevestigt.
  const vulLijst = (dl, regels) => dl.replaceChildren(...regels.map(([k, v]) => {
    const d = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = k; dd.textContent = v; d.append(dt, dd);
    return d;
  }));
  $$('[data-aanvraag]').forEach((f) => {
    const klaar = f.parentNode.querySelector('[data-klaar]'), fout = $('.fout', f);
    const bon = $('[data-bon] dl', f.closest('section'));
    const gekozen = (v) => (v.type === 'radio' ? v.checked : v.value.trim());
    const fotos = [], fotovak = $('[data-fotos]', f), MAX_FOTOS = 30;
    let bezig = 0;
    if (fotovak) {
      const kies = $('input', fotovak), lijst = $('.fotolijst', fotovak), stand = $('.fotostand', fotovak);
      const teken = (melding = '') => {
        lijst.replaceChildren(...fotos.map((foto, i) => {
          const li = document.createElement('li'), img = document.createElement('img'), weg = document.createElement('button');
          img.src = foto.url; img.alt = `Foto ${i + 1}: ${foto.bestand.name}`;
          weg.type = 'button'; weg.textContent = '×'; weg.setAttribute('aria-label', `Verwijder foto ${i + 1}`);
          weg.addEventListener('click', () => { URL.revokeObjectURL(foto.url); fotos.splice(fotos.indexOf(foto), 1); teken(); kies.focus(); });
          li.append(img, weg);
          return li;
        }));
        stand.textContent = [bezig ? "Foto's worden klaargemaakt…" : fotos.length ? `${fotos.length} van maximaal ${MAX_FOTOS} foto's toegevoegd.` : '', melding].filter(Boolean).join(' ');
      };
      kies.addEventListener('change', async () => {
        const gekozenFotos = [...kies.files], goed = gekozenFotos.filter((b) => /^image\/(jpeg|png|webp)$/.test(b.type));
        kies.value = '';
        let teveel = 0;
        bezig += 1;
        teken();
        for (const b of goed) {
          if (fotos.length >= MAX_FOTOS) { teveel += 1; continue; }
          const bestand = await verkleinFoto(b);
          if (fotos.length >= MAX_FOTOS) { teveel += 1; continue; }
          fotos.push({ bestand, url: URL.createObjectURL(bestand) });
        }
        bezig -= 1;
        const fout_ = gekozenFotos.length - goed.length;
        teken([teveel && `${teveel} niet toegevoegd: het maximum is ${MAX_FOTOS}.`, fout_ && `${fout_} overgeslagen: alleen JPG, PNG of WebP.`].filter(Boolean).join(' '));
      });
    }
    // Het nummer blijft gelijk bij opnieuw proberen, zodat een aanvraag nooit dubbel binnenkomt.
    const id = crypto.randomUUID ? crypto.randomUUID() : '';
    /** Stuurt de foto's per drie tegelijk en geeft terug hoeveel er niet aankwamen. */
    const stuurFotos = async (meld) => {
      let volgende = 0, klaarMet = 0, mis = 0;
      const werker = async () => {
        while (volgende < fotos.length) {
          const nr = ++volgende, foto = fotos[nr - 1];
          for (let poging = 0; poging < 2 && foto.verstuurd !== nr; poging++) {
            try {
              const r = await fetch(`${API}/foto?id=${id}&nr=${nr}`, { method: 'POST', body: foto.bestand, signal: AbortSignal.timeout(60000) });
              if (r.ok) foto.verstuurd = nr; else if (r.status < 500) break;
            } catch { /* nog een poging */ }
          }
          if (foto.verstuurd !== nr) mis++;
          meld(`Foto ${++klaarMet} van ${fotos.length} verstuurd`);
        }
      };
      await Promise.all([werker(), werker(), werker()]);
      return mis;
    };
    const antwoorden = () => {
      const regels = $$('[data-label]', f).filter((v) => !v.matches(':disabled') && gekozen(v)).map((v) => [v.dataset.label, v.dataset.tekst || v.value.trim()]);
      const k = regels.findIndex(([naam]) => naam === 'Kenteken');
      if (gevonden && k >= 0) regels.splice(k + 1, 0, ['Auto', gevonden]);
      if (fotos.length) regels.push(["Foto's", String(fotos.length)]);
      return regels;
    };
    if (bon) {
      const bij = () => vulLijst(bon, antwoorden().filter(([k]) => !['Naam', 'Telefoon', 'E-mail'].includes(k)));
      f.addEventListener('stap', bij);
      f.addEventListener('change', bij);
      bij();
    }
    f.addEventListener('input', (e) => { if (e.target.value.trim()) e.target.removeAttribute('aria-invalid'); });
    // Meldt wat er nog leeg is binnen `deel` en zet de cursor daar. Geeft true als alles klopt.
    const compleet = (deel) => {
      const gehad = new Set();
      const leeg = $$('[required],[type=email]', deel).filter((v) => {
        if (v.matches(':disabled') || gehad.has(v.name)) return false;
        gehad.add(v.name);
        const mis = v.type === 'radio' ? !$$('input', f).some((r) => r.name === v.name && r.checked) : v.type === 'tel' ? !telefoonCompleet(v.value) : v.type === 'email' ? Boolean(v.value.trim()) && !emailGoed(v.value) : !v.value.trim();
        if (v.type !== 'radio') v.setAttribute('aria-invalid', mis);
        return mis;
      });
      fout.hidden = !leeg.length;
      if (!leeg.length) return true;
      fout.textContent = `Vul nog in: ${leeg.map((v) => (v.type === 'tel' ? 'volledig telefoonnummer' : v.type === 'email' ? 'geldig e-mailadres' : v.dataset.label.toLowerCase())).join(', ')}.`;
      const eerste = leeg.find((v) => v.offsetParent) || leeg[0];
      eerste.focus({ preventScroll: true });
      eerste.closest('fieldset').scrollIntoView({ block: 'nearest' });
      return false;
    };

    // Stap voor stap: steeds één blok in beeld. Zonder JavaScript staat alles gewoon onder elkaar.
    const blokken = $$('[data-stap-blok]', f);
    let bijStap = 0, verder;
    if (blokken.length) {
      const knoppen = blokken.map((b, i) => {
        const li = document.createElement('li'), k = document.createElement('button');
        k.type = 'button';
        k.textContent = `${i + 1}. ${b.dataset.stapBlok}`;
        k.addEventListener('click', () => naar(i));
        li.append(k);
        $('[data-voortgang]', f).append(li);
        return k;
      });
      const naar = (n, focus = true) => {
        bijStap = n;
        blokken.forEach((b, i) => { b.hidden = i !== n; });
        knoppen.forEach((k, i) => {
          k.disabled = i > n;
          k.className = i < n ? 'gehad' : '';
          if (i === n) k.setAttribute('aria-current', 'step'); else k.removeAttribute('aria-current');
        });
        $('[data-bon]', f).hidden = n === 0;
        fout.hidden = true;
        f.dispatchEvent(new Event('stap'));
        if (!focus) return;
        blokken[n].focus({ preventScroll: true });
        const top = f.getBoundingClientRect().top;
        if (top < 0 || top > innerHeight / 2) f.scrollIntoView({ block: 'start' });
      };
      verder = () => { if (compleet(blokken[bijStap])) naar(bijStap + 1); };
      $$('[data-verder]', f).forEach((b) => b.addEventListener('click', verder));
      $$('[data-terug]', f).forEach((b) => b.addEventListener('click', () => naar(bijStap - 1)));
      // Wie van een autopagina komt, heeft de auto al gekozen.
      naar(auto ? 1 : 0, false);
    }

    const stand = $('[data-stand]', f), nood = $('[data-nood]', f);
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      // Enter in een eerdere stap betekent verder, niet versturen.
      if (blokken.length && bijStap < blokken.length - 1) { verder(); return; }
      if (f.dataset.bezig || !compleet(f)) return;
      if (bezig) { fout.textContent = "Je foto's worden nog klaargemaakt. Probeer het zo nog eens."; fout.hidden = false; return; }
      const regels = antwoorden(), keuze = $('input[name=auto]:checked', f), dag = $('input[name=dag]:checked', f), wens = $('input[name=route]:checked', f);
      const meld = (t) => { stand.textContent = t; stand.hidden = !t; };
      f.dataset.bezig = '1'; fout.hidden = true; nood.hidden = true;
      // `inert` houdt alles vast tijdens het versturen, ook het weghalen van foto's.
      $$('fieldset,button', f).forEach((v) => { v.inert = true; });
      meld(fotos.length ? `${fotos.length === 1 ? 'Je foto wordt' : "Je foto's worden"} verstuurd` : 'Wordt verstuurd');
      let probleem = 'Het versturen lukte niet. Probeer het nog eens, of stuur het via WhatsApp.';
      try {
        const mis = await stuurFotos(meld);
        meld('Bijna klaar');
        const r = await fetch(API, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(60000),
          body: JSON.stringify({
            id, regels: regels.filter(([k]) => k !== "Foto's"), fotosGekozen: fotos.length, website: f.elements.website.value,
            soort: f.dataset.soort === 'auto' ? { inruilen: 'inruil', consignatie: 'consignatie' }[wens.value] || 'taxatie' : f.dataset.soort,
            voertuig: regels.some(([k]) => k === 'Kenteken') ? voertuig : null,
            autoId: keuze && !keuze.matches(':disabled') && keuze.id ? Number(keuze.id.replace('auto-', '')) : null,
            dag: dag ? dag.dataset.iso : '',
          }),
        });
        if (r.status === 400) probleem = (await r.json()).error || probleem;
        if (!r.ok) throw new Error(r.status);
        probleem = '';
        vulLijst($('dl', klaar), regels);
        const fotomis = $('[data-fotomis]', klaar);
        fotomis.hidden = !mis;
        fotomis.textContent = mis ? `Let op: ${mis} van je ${fotos.length} foto's kwamen niet aan. App ze even naar Jimi.` : '';
        f.hidden = true; klaar.hidden = false;
        klaar.focus({ preventScroll: true });
        klaar.scrollIntoView({ block: 'center' });
      } catch {
        fout.textContent = probleem; fout.hidden = false;
        nood.href = WA + encodeURIComponent(berichtTekst(f.dataset.aanvraag, regels)); nood.hidden = false;
      } finally {
        meld('');
        delete f.dataset.bezig;
        $$('fieldset,button', f).forEach((v) => { v.inert = false; });
      }
    });
  });
}
