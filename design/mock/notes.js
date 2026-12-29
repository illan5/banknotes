// Invented, illustrated banknotes used as sample data (not reproductions)
const NOTES = {
  sloth: { value: '10000', country: 'Costa Rica', ink: '#1F4A3A', second: '#C2682C', tint: '#A9CDA0', paper: '#EAF0DA', n: 7 },
  bird: { value: '10000', country: 'Islandia', ink: '#1D3F73', second: '#C08A1E', tint: '#A8C5E6', paper: '#E9F0F5', n: 9 },
  ball: { value: '7', country: 'Fiyi', ink: '#0E5C63', second: '#D9A21B', tint: '#8FD3C8', paper: '#E6F4EC', n: 11 },
  monastery: { value: '1', country: 'Bulgaria', ink: '#7A2A35', second: '#5C7A4A', tint: '#E3B3A6', paper: '#F7ECE4', n: 8 },
  bridge: { value: '500', country: 'Camboya', ink: '#8A2F5B', second: '#C4553A', tint: '#F0B7C6', paper: '#FBEDEE', n: 10 },
  rhino: { value: '10', country: 'Sudáfrica', ink: '#2C5A2B', second: '#9A6B1C', tint: '#B9D68C', paper: '#F0F4DC', n: 6 },
  ship: { value: '100', country: 'Noruega', ink: '#98202F', second: '#2F5D86', tint: '#F3A79B', paper: '#FBEBE4', n: 12 },
  shark: { value: '2000', country: 'Costa Rica', ink: '#1C4A78', second: '#2F8C8C', tint: '#9CC7E0', paper: '#E6F0F3', n: 9 },
  hummingbird: { value: '20000', country: 'Costa Rica', ink: '#8A3A12', second: '#2E7A5A', tint: '#F2BE82', paper: '#FAEEDB', n: 11 },
  lighthouse: { value: '50', country: 'Noruega', ink: '#1F5A3E', second: '#C98A1C', tint: '#A6D3A8', paper: '#EAF3E2', n: 7 },
  axolotl: { value: '50', country: 'México', ink: '#6A2C6E', second: '#D0567A', tint: '#D3B0DC', paper: '#F5EBF4', n: 10 },
  wave: { value: '1000', country: 'Japón', ink: '#274C86', second: '#C6473B', tint: '#B4C3E8', paper: '#EDEFF8', n: 13 }
};
const MOTIFS = {
 "portrait": "<ellipse cx=\"57\" cy=\"56\" rx=\"42\" ry=\"54\" fill=\"var(--p)\" stroke=\"var(--k)\" stroke-width=\"2\"></ellipse><path d=\"M22 86C28 72 44 74 48 66C36 54 38 24 57 24C76 24 78 54 66 66C70 74 86 72 92 86C84 102 70 110 57 110C44 110 30 102 22 86Z\" fill=\"var(--k)\"></path><path d=\"M50 72L57 82L64 72L61 104H53Z\" fill=\"var(--p)\"></path>",
 "sloth": "<path d=\"M-4 26C30 16 78 22 120 12\" stroke=\"var(--s)\" stroke-width=\"7\" fill=\"none\" stroke-linecap=\"round\"></path><path d=\"M22 20C18 44 26 58 36 64M92 14C100 40 92 56 84 64\" stroke=\"var(--k)\" stroke-width=\"11\" fill=\"none\" stroke-linecap=\"round\"></path><ellipse cx=\"60\" cy=\"74\" rx=\"36\" ry=\"26\" fill=\"var(--k)\"></ellipse><circle cx=\"32\" cy=\"82\" r=\"19\" fill=\"var(--k)\"></circle><ellipse cx=\"29\" cy=\"85\" rx=\"14\" ry=\"12\" fill=\"var(--p)\"></ellipse><path d=\"M17 82l9 3M41 82l-9 3\" stroke=\"var(--k)\" stroke-width=\"4\" stroke-linecap=\"round\"></path><ellipse cx=\"29\" cy=\"90\" rx=\"3.5\" ry=\"2.5\" fill=\"var(--k)\"></ellipse>",
 "bird": "<path d=\"M12 46C14 26 38 22 48 36C64 44 92 48 116 72C94 74 84 90 60 88C36 86 26 68 26 52Z\" fill=\"var(--k)\"></path><path d=\"M14 42L-2 46L14 50Z\" fill=\"var(--s)\"></path><circle cx=\"27\" cy=\"40\" r=\"3\" fill=\"var(--p)\"></circle><path d=\"M48 54C66 54 84 64 100 72C80 78 58 74 48 54Z\" fill=\"var(--s)\"></path><path d=\"M56 87v22M68 87v22M48 110h30\" stroke=\"var(--k)\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\"></path>",
 "ball": "<g transform=\"rotate(-24 54 58)\"><path d=\"M-6 58C10 18 98 18 114 58C98 98 10 98 -6 58Z\" fill=\"var(--k)\"></path><path d=\"M13 37Q24 58 13 79M95 37Q84 58 95 79\" stroke=\"var(--p)\" stroke-width=\"5\" fill=\"none\"></path><path d=\"M34 50H74M40 43v14M49 43v14M59 43v14M68 43v14\" stroke=\"var(--p)\" stroke-width=\"3.5\" stroke-linecap=\"round\"></path></g><path d=\"M4 112H110\" stroke=\"var(--s)\" stroke-width=\"4\" stroke-linecap=\"round\"></path>",
 "monastery": "<path d=\"M0 108V62H26V44H86V62H112V108Z\" fill=\"var(--k)\"></path><path d=\"M34 44C34 14 78 14 78 44Z\" fill=\"var(--s)\"></path><path d=\"M56 22V4M50 10h12\" stroke=\"var(--k)\" stroke-width=\"3\"></path><path d=\"M2 62C2 46 24 46 24 62ZM88 62C88 46 110 46 110 62Z\" fill=\"var(--s)\"></path><path d=\"M10 108V84a8 8 0 0 1 16 0V108ZM34 108V78a9 9 0 0 1 18 0V108ZM60 108V78a9 9 0 0 1 18 0V108ZM86 108V84a8 8 0 0 1 16 0V108Z\" fill=\"var(--p)\"></path>",
 "bridge": "<path d=\"M-8 80H122\" stroke=\"var(--k)\" stroke-width=\"6\"></path><path d=\"M30 106V12M86 106V12\" stroke=\"var(--k)\" stroke-width=\"7\"></path><path d=\"M30 16L-6 78M30 16L6 78M30 16L18 78M30 16L42 78M30 16L56 78M86 16L60 78M86 16L74 78M86 16L98 78M86 16L110 78M86 16L122 78\" stroke=\"var(--s)\" stroke-width=\"1.6\"></path><path d=\"M-6 98q10-7 20 0t20 0t20 0t20 0t20 0t20 0\" stroke=\"var(--k)\" stroke-width=\"2.5\" fill=\"none\"></path>",
 "rhino": "<path d=\"M6 74L-6 40L16 56C22 44 36 40 44 44C62 30 98 32 112 52C120 64 116 82 114 106H98L94 84C82 90 66 90 58 84L56 106H40L36 86C22 92 8 88 6 74Z\" fill=\"var(--k)\"></path><path d=\"M36 46L34 32L46 42Z\" fill=\"var(--s)\"></path><path d=\"M16 56L16 42L24 52Z\" fill=\"var(--s)\"></path><circle cx=\"25\" cy=\"63\" r=\"2.6\" fill=\"var(--p)\"></circle>",
 "ship": "<path d=\"M58 6V80\" stroke=\"var(--k)\" stroke-width=\"4\"></path><path d=\"M24 14H92C98 34 96 50 90 62H26C20 48 18 32 24 14Z\" fill=\"var(--s)\"></path><path d=\"M38 14C34 32 34 48 40 62M58 14V62M78 14C82 32 82 48 76 62\" stroke=\"var(--p)\" stroke-width=\"2.5\" fill=\"none\"></path><path d=\"M-6 46C-2 78 6 82 22 82H94C110 82 118 76 120 44C128 78 112 102 88 102H28C4 102 -12 80 -6 46Z\" fill=\"var(--k)\"></path><path d=\"M28 90h.1M44 90h.1M60 90h.1M76 90h.1M92 90h.1\" stroke=\"var(--p)\" stroke-width=\"8\" stroke-linecap=\"round\"></path>",
 "wave": "<circle cx=\"92\" cy=\"28\" r=\"15\" fill=\"var(--s)\"></circle><path d=\"M-6 106C4 60 20 22 60 20C84 20 92 40 80 52C76 40 62 38 56 50C46 70 72 92 122 84V108H-6Z\" fill=\"var(--k)\"></path><path d=\"M6 104C12 70 26 42 50 34M22 106C24 82 32 64 42 54M46 106C44 96 42 88 44 80\" stroke=\"var(--p)\" stroke-width=\"2.5\" fill=\"none\" stroke-linecap=\"round\"></path>",
 "shark": "<path d=\"M-6 62C16 40 48 36 76 46L112 24C108 42 108 52 114 72L84 60C62 80 22 82 -6 62Z\" fill=\"var(--k)\"></path><path d=\"M42 41C46 26 56 18 68 14C62 26 62 34 66 44ZM44 70C46 84 40 92 30 96C32 86 30 78 28 72Z\" fill=\"var(--k)\"></path><path d=\"M0 65C20 76 46 74 66 66C46 68 20 68 0 65Z\" fill=\"var(--p)\"></path><circle cx=\"14\" cy=\"55\" r=\"2.6\" fill=\"var(--p)\"></circle><path d=\"M30 50v14M36 49v15M42 49v14\" stroke=\"var(--p)\" stroke-width=\"1.8\"></path><path d=\"M-6 106q10-7 20 0t20 0t20 0t20 0t20 0t20 0\" stroke=\"var(--s)\" stroke-width=\"3\" fill=\"none\"></path>",
 "hummingbird": "<path d=\"M-10 50L26 52\" stroke=\"var(--k)\" stroke-width=\"3\" stroke-linecap=\"round\"></path><circle cx=\"35\" cy=\"51\" r=\"13\" fill=\"var(--k)\"></circle><circle cx=\"32\" cy=\"48\" r=\"2.6\" fill=\"var(--p)\"></circle><path d=\"M38 40C64 46 78 66 80 82L112 108L74 98C52 96 34 80 32 60Z\" fill=\"var(--k)\"></path><path d=\"M52 56C54 30 72 8 104 2C104 32 90 56 66 66ZM60 66C80 56 100 54 118 60C104 74 86 80 70 78Z\" fill=\"var(--s)\"></path><path d=\"M30 62C36 72 44 76 50 74C44 66 40 62 34 60Z\" fill=\"var(--s)\"></path>",
 "lighthouse": "<path d=\"M48 22L-6 8V34ZM70 22L122 8V34Z\" fill=\"var(--s)\" opacity=\".7\"></path><path d=\"M44 96L50 34H68L74 96Z\" fill=\"var(--k)\"></path><path d=\"M48.500 50H69.500L71 64H47ZM45.500 78H72.500L74 92H44Z\" fill=\"var(--p)\"></path><path d=\"M46 34H72M50 32V14H68V32M46 14L59 2L72 14Z\" fill=\"var(--s)\" stroke=\"var(--k)\" stroke-width=\"3\"></path><path d=\"M14 110C22 92 40 96 58 94C80 92 96 96 106 110Z\" fill=\"var(--k)\"></path>",
 "axolotl": "<path d=\"M36 78C60 60 92 70 124 100C96 104 60 104 40 96Z\" fill=\"var(--k)\"/><path d=\"M52 94L46 110M76 98L82 112\" stroke=\"var(--k)\" stroke-width=\"7\" stroke-linecap=\"round\"/><g stroke=\"var(--s)\" stroke-width=\"6\" stroke-linecap=\"round\" fill=\"none\"><path d=\"M8 48Q-4 40-8 26M6 58Q-8 56-16 46M10 68Q-4 72-14 68M64 48Q76 40 80 26M66 58Q80 56 88 46M62 68Q76 72 86 68\"/></g><ellipse cx=\"36\" cy=\"58\" rx=\"33\" ry=\"25\" fill=\"var(--k)\"/><circle cx=\"19\" cy=\"54\" r=\"4\" fill=\"var(--p)\"/><circle cx=\"53\" cy=\"54\" r=\"4\" fill=\"var(--p)\"/><path d=\"M24 67Q36 76 48 67\" stroke=\"var(--p)\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\"/>"
};
function rosette(cx, cy, r, n, amp) {
  let d = '';
  for (let k = 0; k < 5; k++) {
    for (let i = 0; i <= 180; i++) {
      const a = (i / 180) * Math.PI * 2;
      const q = r * (0.62 + amp * Math.sin(n * a + (k * Math.PI * 2) / 5));
      d += (i ? 'L' : 'M') + (cx + q * Math.cos(a)).toFixed(1) + ' ' + (cy + q * Math.sin(a)).toFixed(1);
    }
  }
  return d;
}
function waves(n) {
  let d = '';
  for (let k = 0; k < 15; k++) {
    for (let x = 8; x <= 332; x += 6) {
      const y = 12 + k * 9.7 + 5 * Math.sin(x / (n + 9) + k * 0.7);
      d += (x === 8 ? 'M' : 'L') + x + ' ' + Math.max(8, Math.min(152, y)).toFixed(1);
    }
  }
  return d;
}
// Paper edge: nearly straight, with a slight bow of its own
function edge(n) {
  const p = [], b = (t, k) => 0.5 + 0.5 * Math.sin(t * 3 + n * k) + 0.12 * Math.sin(t * 23 + n);
  for (let i = 0; i <= 14; i++) p.push([(i / 14) * 99.4 + 0.3, b(i / 14, 1.3)]);
  for (let i = 1; i <= 8; i++) p.push([100 - 0.45 * b(i / 8, 2.1), (i / 8) * 98.6 + 0.6]);
  for (let i = 13; i >= 0; i--) p.push([(i / 14) * 99.4 + 0.3, 100 - b(i / 14, 0.7)]);
  for (let i = 7; i >= 1; i--) p.push([0.45 * b(i / 8, 1.7), (i / 8) * 98.6 + 0.6]);
  return 'polygon(' + p.map(([x, y]) => x.toFixed(2) + '% ' + y.toFixed(2) + '%').join(',') + ')';
}
const cache = {};
// portrait: true draws the front (portrait), false the back (motif)
function drawNote(kind, portrait, label) {
  const key = kind + portrait;
  if (!cache[key]) {
    const c = NOTES[kind], size = c.value.length > 4 ? 27 : c.value.length > 3 ? 33 : 40;
    const [a, b] = portrait ? [rosette(185, 80, 78, c.n, 0.36), rosette(185, 80, 44, c.n + 3, 0.34)] : [rosette(62, 91, 44, c.n, 0.34), rosette(292, 82, 34, c.n + 3, 0.34)];
    cache[key] = `<span style="clip-path:${edge(c.n + c.value.length)};--k:${c.ink};--s:${c.second};--t:${c.tint};--p:${c.paper}"><svg viewBox="0 0 340 160" role="img" aria-label="LABEL"><rect width="340" height="160" fill="var(--p)"/><rect width="118" height="160" fill="var(--t)" opacity=".55"/><rect x="250" width="90" height="160" fill="var(--t)" opacity=".35"/><g fill="none"><path d="${waves(c.n)}" stroke="var(--k)" stroke-width=".5" opacity=".38"/><path d="${a}" stroke="var(--k)" stroke-width=".55" opacity=".6"/><path d="${b}" stroke="var(--s)" stroke-width=".6" opacity=".85"/><rect x="7" y="7" width="326" height="146" stroke="var(--k)"/></g><g transform="translate(128 24)">${MOTIFS[portrait ? 'portrait' : kind]}</g><g fill="var(--k)" font-family="'Rozha One',Georgia,serif"><text x="17" y="46" font-size="${size}">${c.value}</text><text x="323" y="144" text-anchor="end" font-size="19">${c.value}</text></g><g fill="var(--k)" font-family="'Work Sans',sans-serif" font-weight="600"><text x="17" y="144" font-size="9.5">${c.country}</text><text x="323" y="24" text-anchor="end" font-size="8">BM ${c.n * 104729 + 300017}</text></g></svg><img class="paper" src="paper.png" alt=""></span>`;
  }
  return cache[key].replace('LABEL', label);
}
const SAMPLE_CORNERS = {"front": [[0.1524, 0.364], [0.803, 0.2707], [0.8706, 0.6519], [0.162, 0.7628]], "back": [[0.201, 0.3007], [0.8533, 0.3103], [0.8475, 0.7388], [0.1552, 0.6918]]};
