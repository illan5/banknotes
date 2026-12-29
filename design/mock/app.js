{
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Active currencies (ISO 4217, without funds, metals or test codes) and where they are used
const CURRENCIES = 'AED:AE,AFN:AF,ALL:AL,AMD:AM,AOA:AO,ARS:AR,AUD:AU KI NR TV,AWG:AW,AZN:AZ,BAM:BA,BBD:BB,BDT:BD,BHD:BH,BIF:BI,BMD:BM,BND:BN,BOB:BO,BRL:BR,BSD:BS,BTN:BT,BWP:BW,BYN:BY,BZD:BZ,CAD:CA,CDF:CD,CHF:CH LI,CLP:CL,CNY:CN,COP:CO,CRC:CR,CUP:CU,CVE:CV,CZK:CZ,DJF:DJ,DKK:DK FO GL,DOP:DO,DZD:DZ,EGP:EG,ERN:ER,ETB:ET,EUR:DE AD AT BE BG CY HR SK SI ES EE FI FR GR IE IT XK LV LT LU MT MC ME NL PT SM VA,FJD:FJ,FKP:FK,GBP:GB GG IM JE,GEL:GE,GHS:GH,GIP:GI,GMD:GM,GNF:GN,GTQ:GT,GYD:GY,HKD:HK,HNL:HN,HTG:HT,HUF:HU,IDR:ID,ILS:IL PS,INR:IN BT,IQD:IQ,IRR:IR,ISK:IS,JMD:JM,JOD:JO,JPY:JP,KES:KE,KGS:KG,KHR:KH,KMF:KM,KPW:KP,KRW:KR,KWD:KW,KYD:KY,KZT:KZ,LAK:LA,LBP:LB,LKR:LK,LRD:LR,LSL:LS,LYD:LY,MAD:MA EH,MDL:MD,MGA:MG,MKD:MK,MMK:MM,MNT:MN,MOP:MO,MRU:MR,MUR:MU,MVR:MV,MWK:MW,MXN:MX,MYR:MY,MZN:MZ,NAD:NA,NGN:NG,NIO:NI,NOK:NO SJ BV,NPR:NP,NZD:NZ CK NU PN TK,OMR:OM,PAB:PA,PEN:PE,PGK:PG,PHP:PH,PKR:PK,PLN:PL,PYG:PY,QAR:QA,RON:RO,RSD:RS,RUB:RU,RWF:RW,SAR:SA,SBD:SB,SCR:SC,SDG:SD,SEK:SE,SGD:SG,SHP:SH,SLE:SL,SOS:SO,SRD:SR,SSP:SS,STN:ST,SVC:SV,SYP:SY,SZL:SZ,THB:TH,TJS:TJ,TMT:TM,TND:TN,TOP:TO,TRY:TR,TTD:TT,TWD:TW,TZS:TZ,UAH:UA,UGX:UG,USD:US EC SV PA PR,UYU:UY,UZS:UZ,VES:VE,VND:VN,VUV:VU,WST:WS,XAF:CM TD CG GA GQ CF,XCD:AG DM GD KN LC VC,XCG:CW SX,XOF:BJ BF CI GW ML NE SN TG,XPF:NC PF WF,YER:YE,ZAR:ZA LS NA,ZMW:ZM,ZWG:ZW';
const NAMES = { CRC: 'Colón costarricense', JPY: 'Yen japonés', FJD: 'Dólar fiyiano', NOK: 'Corona noruega', ZAR: 'Rand sudafricano', KHR: 'Riel camboyano', ISK: 'Corona islandesa', BGN: 'Lev búlgaro', XCG: 'Florín caribeño', ZWG: 'Oro de Zimbabue', SLE: 'Leona' };
const curNames = new Intl.DisplayNames(['es'], { type: 'currency' }), regNames = new Intl.DisplayNames(['es'], { type: 'region' });
const curName = (c) => NAMES[c] || cap(curNames.of(c));
const currencies = CURRENCIES.split(',').map((x) => { const [code, r] = x.split(':'); return { code, name: curName(code), countries: r.split(' ').map((k) => regNames.of(k)).join(', ') }; });
const active = new Set(currencies.map((c) => c.code));

// Units per euro, 28 Dec 2026
const RATES = { EUR: 1, CRC: 474.31044, JPY: 173.228998, FJD: 2.471538, NOK: 10.652533, ZAR: 18.984197, KHR: 4365.263158, ISK: 135.824059, BGN: 1.95583, CHF: 0.923037, MXN: 21.250829 };
const eur = (n) => RATES[n.code] ? Math.round(n.amount / RATES[n.code] * 100) / 100 : null;
const money = (v) => v.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const num = (v) => v >= 10000 ? v.toLocaleString('es-ES').replace(/\./g, ' ') : String(v).replace('.', ',');

const notes = [
  { kind: 'sloth', code: 'CRC', country: 'Costa Rica', amount: 10000, unit: 'colones', year: 2009, by: 'Marta', text: 'En una cara está José Figueres Ferrer, que abolió el ejército del país en 1948. En la otra, un perezoso entre las ramas del bosque.' },
  { kind: 'shark', code: 'CRC', country: 'Costa Rica', amount: 2000, unit: 'colones', year: 2009, by: 'Marta', text: 'Mauro Fernández Acuña, que reformó la educación del país. En el reverso, un tiburón toro y la vida del arrecife.' },
  { kind: 'hummingbird', code: 'CRC', country: 'Costa Rica', amount: 20000, unit: 'colones', year: 2009, by: 'Luis', text: 'La escritora Carmen Lyra. En el reverso, un colibrí volcanero en el páramo.' },
  { kind: 'wave', code: 'JPY', country: 'Japón', amount: 1000, unit: 'yenes', year: 2024, by: 'Kenji', text: 'El bacteriólogo Kitasato Shibasaburō. En el reverso, La gran ola de Kanagawa, de Hokusai.' },
  { kind: 'ball', code: 'FJD', country: 'Fiyi', amount: 7, unit: 'dólares', year: 2017, by: 'Lucía', text: 'Un valor rarísimo, el 7, para celebrar el oro olímpico de Fiyi en rugby a siete en Río 2016.' },
  { kind: 'ship', code: 'NOK', country: 'Noruega', amount: 100, unit: 'coronas', year: 2016, by: 'Andrés', text: 'El barco vikingo de Gokstad. Toda la serie está dedicada al mar.' },
  { kind: 'lighthouse', code: 'NOK', country: 'Noruega', amount: 50, unit: 'coronas', year: 2017, by: 'Andrés', text: 'El faro de Utvær, en el punto más occidental de Noruega.' },
  { kind: 'rhino', code: 'ZAR', country: 'Sudáfrica', amount: 10, unit: 'rands', year: 2012, by: 'Paula', text: 'Nelson Mandela en una cara y un rinoceronte en la otra.' },
  { kind: 'bridge', code: 'KHR', country: 'Camboya', amount: 500, unit: 'rieles', year: 2014, by: 'Marta', text: 'El rey Norodom Sihamoní. En el reverso, los puentes que cruzan el Mekong.' },
  { kind: 'bird', code: 'ISK', country: 'Islandia', amount: 10000, unit: 'coronas', year: 2013, by: 'Tomás', text: 'El poeta Jónas Hallgrímsson y un chorlito dorado, el pájaro que anuncia la primavera en Islandia.' },
  { kind: 'monastery', code: 'BGN', country: 'Bulgaria', amount: 1, unit: 'lev', year: 1999, by: 'Elena', text: 'San Juan de Rila y el monasterio que fundó en las montañas. Bulgaria cambió el lev por el euro en 2026.' }
];
notes.forEach((n, i) => { n.id = i + 1; });
const value = (n) => num(n.amount) + ' ' + (n.unit || n.code);
const byCode = (code) => notes.filter((n) => n.code === code);
const codes = () => [...new Set(notes.map((n) => n.code))];
const total = (list) => { const v = list.map(eur).filter((x) => x !== null); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) * 100) / 100 : null; };

// A note is either drawn (sample data) or a real cropped photo
const shot = (n, back, mini) => {
  const cls = 'note' + (mini ? ' mini' : ''), src = back ? n.backImg : n.frontImg;
  if (src) return `<span class="${cls}"><span><img src="${src}" alt="${back ? 'Reverso' : 'Anverso'} del billete de ${esc(value(n))}"></span></span>`;
  if (!n.kind) return `<span class="${cls}"><span style="display:grid;place-items:center;aspect-ratio:340/160;background:var(--light)">Sin foto</span></span>`;
  return `<span class="${cls}">${drawNote(n.kind, !back, `Ilustración de un billete de ${value(n)}, ${n.country}`)}</span>`;
};
const cover = (n, mini) => shot(n, !n.frontImg || !!n.coverBack, mini);

function renderHome() {
  const got = codes().filter((c) => active.has(c)).length, left = active.size - got, pct = Math.round(got / active.size * 100);
  $('summary').innerHTML = `<strong>${notes.length} billetes de ${codes().length} divisas</strong>, que hoy valdrían ${money(total(notes))}. Tengo ${got} de las ${active.size} divisas activas, un ${pct} %, y me faltan ${left}. <a href="#divisas"><strong>Ver cuáles</strong></a>`;
  $('cur-summary').innerHTML = `<strong>${got} conseguidas de ${active.size}</strong>, un ${pct} %. Me faltan ${left}.`;
  const fan = [['0,5%', -2], ['4%,-5%', 5], ['-3%,-15%', -9]], open = [['0,20%', -2], ['8%,-6%', 6], ['-8%,-26%', -10]];
  $('groups').innerHTML = codes().map((code) => {
    const g = byCode(code), one = g.length === 1, n = g[0], sum = total(g);
    const lean = ((n.id * 37) % 11) - 5 || 3;
    const layers = g.slice(0, 3).map((x, i) => {
      const pose = one ? `rotate(${lean}deg)` : `translate(${fan[i][0]}) rotate(${fan[i][1]}deg)`;
      const wide = one ? `translateY(-5px) rotate(${lean / 3}deg)` : `translate(${open[i][0]}) rotate(${open[i][1]}deg)`;
      return `<span style="--pose:${pose};--open:${wide}">${cover(x)}</span>`;
    }).reverse().join('');
    const people = [...new Set(g.map((x) => x.by))];
    const detail = one ? `${value(n)}, ${n.year}${active.has(code) ? '' : '. Divisa histórica'}` : `${g.length} billetes: ${new Intl.ListFormat('es').format(g.map((x) => x.amount).sort((a, b) => a - b).map(num))}`;
    return `<a class="group" id="g-${code}" href="${one ? '#billete-' + n.id : '#divisa-' + code.toLowerCase()}"><span class="place"><span class="pile" style="--w:${one ? 80 + (n.id * 7) % 15 : 88}%">${layers}</span></span><span><h2>${esc(curName(code))}</h2><p>${esc(detail)}</p>${sum === null ? '' : `<p><strong>${money(sum)}${one ? '' : ' en total'}</strong></p>`}<p class="hand">de ${esc(new Intl.ListFormat('es').format(people))}</p></span></a>`;
  }).join('');
}

function renderGroup(code) {
  const g = byCode(code), sum = total(g);
  $('group-title').textContent = curName(code);
  $('group-sum').innerHTML = `${g.length} billetes de ${esc(new Intl.ListFormat('es').format([...new Set(g.map((n) => n.country))]))}. ${sum === null ? '' : `<strong>En total, ${money(sum)}.</strong>`}`;
  $('spread').innerHTML = g.map((n, i) => `<a href="#billete-${n.id}"><span style="transform:rotate(${[-3, 2.5, -1.5, 3][i % 4]}deg)">${cover(n)}</span><span class="row"><span><h2>${esc(value(n))}</h2><p>${n.year}${eur(n) === null ? '' : `, <strong>${money(eur(n))}</strong>`}</p></span><p class="hand">de ${esc(n.by)}</p></span></a>`).join('');
}

let front = false;
function setFace(f) {
  front = f;
  $('flip').classList.toggle('turned', f);
  $('show-front').setAttribute('aria-pressed', f); $('show-back').setAttribute('aria-pressed', !f);
}
function renderNote(n) {
  $('flip').innerHTML = `<span>${shot(n, true)}</span><span>${shot(n, false)}</span>`;
  setFace(!!n.frontImg && !n.coverBack);
  $('note-title').textContent = n.country;
  $('note-by').textContent = 'de ' + n.by;
  $('note-data').innerHTML = [['Valor', value(n)], ['En euros', eur(n) === null ? 'Sin cambio en esta maqueta' : money(eur(n))], ['Divisa', `${curName(n.code)} (${n.code})${active.has(n.code) ? '' : ', histórica'}`], ['Año', n.year]].map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('');
  $('note-text').textContent = n.text;
  const others = byCode(n.code).length - 1;
  $('note-more').innerHTML = others ? `<a href="#divisa-${n.code.toLowerCase()}">Ver ${others === 1 ? 'el otro billete' : `los otros ${others} billetes`} de esta divisa</a>` : '';
}
$('flip').onclick = () => setFace(!front);
$('show-front').onclick = () => setFace(true);
$('show-back').onclick = () => setFace(false);

let filter = 'all';
const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function renderRows() {
  const q = norm($('search').value.trim());
  const list = currencies.filter((c) => { const have = byCode(c.code).length > 0; return (filter === 'all' || have === (filter === 'have')) && norm([c.code, c.name, c.countries].join(' ')).includes(q); });
  $('rows').innerHTML = list.map((c) => {
    const g = byCode(c.code), sum = total(g), url = g.length === 1 ? '#billete-' + g[0].id : '#divisa-' + c.code.toLowerCase();
    const pile = g.slice(0, 2).map((n, i) => `<span style="--pose:${i ? 'translate(7px,-5px) rotate(7deg)' : 'rotate(-2deg)'}">${cover(n, true)}</span>`).reverse().join('');
    return `<tr${g.length ? ' class="have"' : ''}><td>${g.length ? `<a class="mini-pile" href="${url}" aria-label="Ver ${esc(c.name)}">${pile}</a>` : ''}</td><th scope="row">${c.code}</th><td><b>${g.length ? `<a href="${url}">${esc(c.name)}</a>` : esc(c.name)}</b><small>${esc(c.countries)}</small></td><td>${g.length ? `${g.length} ${g.length === 1 ? 'billete' : 'billetes'}${sum === null ? '' : `<br><strong>${money(sum)}</strong>`}` : ''}</td></tr>`;
  }).join('');
  $('no-rows').hidden = list.length > 0;
  document.querySelectorAll('#filters button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.f === filter));
}
$('search').oninput = renderRows;
$('filters').onclick = (e) => { if (e.target.dataset.f) { filter = e.target.dataset.f; renderRows(); } };

// --- Add a banknote
let draft, corners, natural;
const SAMPLE = { front: { src: 'sample-front.jpg', corners: SAMPLE_CORNERS.front }, back: { src: 'sample-back.jpg', corners: SAMPLE_CORNERS.back } };
const steps = ['pick', 'crop', 'review'];
function step(name) {
  steps.forEach((s) => { $('step-' + s).hidden = s !== name; });
  scrollTo(0, 0);
  $(name + '-title').focus({ preventScroll: true });
}
const side = () => draft.front ? 'back' : 'front';
function pick() {
  const back = side() === 'back';
  $('pick-title').textContent = back ? 'Ahora, el reverso' : 'Añade un billete';
  $('pick-text').textContent = back ? 'Dale la vuelta y haz la segunda foto.' : 'Empieza por el anverso. Las fotos se recortan aquí mismo y no salen de tu navegador.';
  $('use-sample').hidden = back; $('skip-back').hidden = !back;
  step('pick');
}
function restart() { draft = { sample: false }; $('form').reset(); pick(); }
function openPhoto(url, at) {
  $('photo').onload = () => { natural = [$('photo').naturalWidth, $('photo').naturalHeight]; $('stage').style.aspectRatio = natural.join('/'); drawCorners(); step('crop'); };
  $('photo').onerror = () => toast('No se ha podido abrir esa imagen. Prueba con un JPG o PNG.');
  corners = at.map((p) => [...p]);
  $('crop-title').textContent = side() === 'front' ? 'Ajusta el anverso' : 'Ajusta el reverso';
  $('photo').src = url;
}
async function openSample() {
  draft.sample = true;
  const s = SAMPLE[side()];
  try { openPhoto(URL.createObjectURL(await (await fetch(s.src)).blob()), s.corners); } catch { toast('No se ha podido cargar la foto de ejemplo. Vuelve a intentarlo.'); }
}
const LABELS = ['superior izquierda', 'superior derecha', 'inferior derecha', 'inferior izquierda'];
const handles = LABELS.map((l, i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'corner'; b.setAttribute('aria-label', 'Esquina ' + l);
  const move = (x, y) => { corners[i] = [Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))]; drawCorners(); };
  b.onpointerdown = (e) => { b.setPointerCapture(e.pointerId); e.preventDefault(); b.focus(); };
  b.onpointermove = (e) => { if (!b.hasPointerCapture(e.pointerId)) return; const r = $('stage').getBoundingClientRect(); move((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
  b.onkeydown = (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); move(corners[i][0] + d[0] * .004, corners[i][1] + d[1] * .004); } };
  $('stage').append(b);
  return b;
});
function drawCorners() {
  corners.forEach(([x, y], i) => { handles[i].style.left = x * 100 + '%'; handles[i].style.top = y * 100 + '%'; });
  const d = 'M' + corners.map(([x, y]) => `${x * 100} ${y * 100}`).join('L') + 'Z';
  $('outline').setAttribute('d', d); $('shade').setAttribute('d', 'M0 0H100V100H0Z' + d);
}
// Homography from the output rectangle to the four picked corners
function homography(w, h, p) {
  const src = [[0, 0], [w, 0], [w, h], [0, h]], m = [];
  src.forEach(([x, y], i) => { const [u, v] = p[i]; m.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]); });
  for (let c = 0; c < 8; c++) {
    let r = c; for (let i = c + 1; i < 8; i++) if (Math.abs(m[i][c]) > Math.abs(m[r][c])) r = i;
    [m[c], m[r]] = [m[r], m[c]];
    if (Math.abs(m[c][c]) < 1e-9) return null;
    for (let i = 0; i < 8; i++) if (i !== c) { const f = m[i][c] / m[c][c]; for (let j = c; j < 9; j++) m[i][j] -= f * m[c][j]; }
  }
  return m.map((r, i) => r[8] / r[i]);
}
function convex(p) {
  return p.every((a, i) => { const b = p[(i + 1) % 4], c = p[(i + 2) % 4]; return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 0; });
}
function cropPhoto() {
  const k = Math.min(1, 1800 / Math.max(...natural)), sw = Math.round(natural[0] * k), sh = Math.round(natural[1] * k);
  const p = corners.map(([x, y]) => [x * (sw - 1), y * (sh - 1)]), len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  if (!convex(p)) return null;
  const a = document.createElement('canvas'); a.width = sw; a.height = sh;
  const ac = a.getContext('2d', { willReadFrequently: true }); ac.drawImage($('photo'), 0, 0, sw, sh);
  const s = ac.getImageData(0, 0, sw, sh).data;
  const ratio = (len(p[0], p[3]) + len(p[1], p[2])) / (len(p[0], p[1]) + len(p[3], p[2]));
  const W = ratio > 1 ? Math.round(900 / ratio) : 900, H = Math.round(W * ratio), h = homography(W, H, p);
  if (!h || W < 20 || H < 20) return null;
  const b = document.createElement('canvas'); b.width = W; b.height = H;
  const bc = b.getContext('2d'), out = bc.createImageData(W, H), o = out.data;
  for (let y = 0, q = 0; y < H; y++) for (let x = 0; x < W; x++, q += 4) {
    const z = h[6] * x + h[7] * y + 1, u = Math.min(sw - 2, Math.max(0, (h[0] * x + h[1] * y + h[2]) / z)), v = Math.min(sh - 2, Math.max(0, (h[3] * x + h[4] * y + h[5]) / z));
    const ui = u | 0, vi = v | 0, fu = u - ui, fv = v - vi, i = (vi * sw + ui) * 4, j = i + sw * 4;
    for (let c = 0; c < 3; c++) o[q + c] = (s[i + c] * (1 - fu) + s[i + 4 + c] * fu) * (1 - fv) + (s[j + c] * (1 - fu) + s[j + 4 + c] * fu) * fv;
    o[q + 3] = 255;
  }
  bc.putImageData(out, 0, 0);
  return new Promise((r) => b.toBlob((blob) => r(URL.createObjectURL(blob)), 'image/webp', .88));
}
function showEur() {
  const n = { code: $('currency').value, amount: +$('amount').value }, v = n.amount > 0 ? eur(n) : null;
  $('eur').innerHTML = v === null ? (n.amount > 0 && n.code ? 'Esta maqueta no tiene el cambio de esa divisa. La web real sí lo calculará.' : '') : `<strong>Equivale a ${money(v)}</strong>, con el cambio del 28 de diciembre de 2026.`;
}
function review() {
  $('shots').innerHTML = [['front', 'Anverso'], ['back', 'Reverso']].filter(([k]) => draft[k]).map(([k, l]) => `<div><span class="note"><span><img src="${draft[k]}" alt="${l} recortado"></span></span><p>${l}</p></div>`).join('');
  $('review-text').textContent = draft.sample ? 'Así propondrá la IA los datos a partir de las fotos. Corrige lo que haga falta.' : 'En la web real la IA los rellenará a partir de las fotos. En esta maqueta, escríbelos tú.';
  if (draft.sample) Object.entries({ country: 'México', currency: 'MXN', amount: 50, year: 2021, description: 'En una cara, la fundación de Tenochtitlan. En la otra, un ajolote entre las plantas de Xochimilco.' }).forEach(([k, v]) => { $(k).value = v; });
  $('year').classList.toggle('check', draft.sample); $('year-hint').hidden = !draft.sample;
  showEur(); step('review');
}
$('currency').innerHTML = '<option value="">Elige una divisa</option>' + currencies.map((c) => `<option value="${c.code}">${c.code}, ${esc(c.name)}</option>`).join('') + '<option value="BGN">BGN, Lev búlgaro (histórica)</option>';
$('currency').onchange = showEur; $('amount').oninput = showEur;
$('use-photo').onclick = () => $('file').click();
$('file').onchange = (e) => { const f = e.target.files[0]; if (f) openPhoto(URL.createObjectURL(f), [[.12, .3], [.88, .3], [.88, .7], [.12, .7]]); e.target.value = ''; };
$('use-sample').onclick = openSample;
$('skip-back').onclick = review;
$('retake').onclick = () => { if (!draft.front) draft.sample = false; pick(); };
$('restart').onclick = restart;
$('crop').onclick = async () => {
  const url = await cropPhoto();
  if (!url) return toast('Las esquinas se cruzan. Colócalas sobre los bordes del billete.');
  $('toast').hidden = true;
  draft[side()] = url;
  if (draft.back) review(); else if (draft.sample) openSample(); else pick();
};
$('form').onsubmit = (e) => {
  e.preventDefault();
  const n = { id: notes.length + 1, code: $('currency').value, country: $('country').value.trim(), amount: +$('amount').value, unit: $('currency').value === 'MXN' ? 'pesos' : '', year: +$('year').value, by: $('by').value.trim(), text: $('description').value.trim(), frontImg: draft.front, backImg: draft.back, coverBack: draft.sample && !!draft.back };
  notes.push(n); restart();
  location.hash = 'coleccion';
  toast(`Billete publicado: ${value(n)}. Al recargar la maqueta se borrará.`);
  setTimeout(() => $('g-' + n.code).scrollIntoView({ block: 'center' }), 60);
};

let timer;
function toast(t) { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(timer); timer = setTimeout(() => { $('toast').hidden = true; }, 8000); }

const views = ['coleccion', 'divisas', 'divisa', 'billete', 'anadir'];
function route(first) {
  const [name, id] = location.hash.slice(1).split('-');
  let v = views.includes(name) ? name : 'coleccion';
  const n = notes.find((x) => x.id === +id), code = (id || '').toUpperCase();
  if (v === 'billete' && !n || v === 'divisa' && !byCode(code).length) v = 'coleccion';
  if (v === 'coleccion' || v === 'divisas') renderHome();
  if (v === 'divisas') renderRows();
  if (v === 'divisa') renderGroup(code);
  if (v === 'billete') renderNote(n);
  views.forEach((x) => { $('view-' + x).hidden = x !== v; });
  document.querySelectorAll('nav a').forEach((a) => { if (a.hash === '#' + v || (a.hash === '#coleccion' && (v === 'billete' || v === 'divisa'))) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (first !== true) scrollTo(0, 0);
}
restart();
addEventListener('hashchange', route);
route(true);
}
