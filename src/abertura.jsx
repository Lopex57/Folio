import { useCallback, useEffect, useRef } from "react";
import { PERFIL, INTRO } from "./config.js";
import { SEM_MOVIMENTO, fmt } from "./ambiente.js";

/* ============================================================
   ABERTURA: motor do terminal
   A tela é uma grade de células (colunas x linhas), como um terminal de verdade.
   O diagrama é montado com caracteres de caixa e depois "traçado" a partir das
   fontes, numa busca em largura: o traço se divide em volta de cada caixa e se
   junta de novo do outro lado, como os dados passando pelo pipeline.
   ============================================================ */
const FAMILIA = '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const LH = 1.5; // altura da linha, em relação ao tamanho da fonte
const LIG = { "─": "LR", "│": "DU", "┌": "DR", "┐": "DL", "└": "RU", "┘": "LU", "├": "DRU", "┤": "DLU", "┬": "DLR", "┴": "LRU", "┼": "DLRU", "►": "LR", "▼": "DU" };
const CAR = {};
Object.keys(LIG).forEach((k) => { if (k !== "►" && k !== "▼") CAR[LIG[k]] = k; });
const charDe = (d) => CAR[["D", "L", "R", "U"].filter((x) => d.includes(x)).join("")] || "─";
const suave = (x) => 1 - Math.pow(1 - x, 3);
const hhmmss = (ms) => {
  const d = new Date(ms);
  return [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, "0")).join(":");
};
const comprimento = (segs) => segs.reduce((s, x) => s + x.s.length, 0);

function lerCores() {
  const s = getComputedStyle(document.documentElement);
  const v = (n, f) => (s.getPropertyValue(n) || "").trim() || f;
  return {
    bg: v("--bg", "#0E1114"), fg: v("--fg", "#D6DCE2"), muted: v("--muted", "#7C8793"),
    line: v("--line", "#262D35"), accent: v("--accent", "#E6A23C"), ok: v("--ok", "#6FBF8E"),
  };
}

function grade(rows, cols) {
  const a = Array.from({ length: rows }, () => Array(cols).fill(" "));
  const g = {
    rows, cols, a,
    set(r, c, ch) { if (r >= 0 && r < rows && c >= 0 && c < cols) a[r][c] = ch; },
    h(r, c0, c1) { for (let c = c0; c <= c1; c++) g.set(r, c, "─"); },
    v(c, r0, r1) { for (let r = r0; r <= r1; r++) g.set(r, c, "│"); },
    caixa(r, c, w, h) {
      g.h(r, c + 1, c + w - 2); g.h(r + h - 1, c + 1, c + w - 2);
      g.v(c, r + 1, r + h - 2); g.v(c + w - 1, r + 1, r + h - 2);
      g.set(r, c, "┌"); g.set(r, c + w - 1, "┐"); g.set(r + h - 1, c, "└"); g.set(r + h - 1, c + w - 1, "┘");
      return { r, c, w, h };
    },
  };
  return g;
}

// expande pontos de passagem (sempre na horizontal ou na vertical) em uma lista de células
function trilha(pts) {
  const out = [pts[0].slice()];
  for (let i = 0; i < pts.length - 1; i++) {
    let [r, c] = pts[i];
    const [r1, c1] = pts[i + 1];
    const dr = Math.sign(r1 - r), dc = Math.sign(c1 - c);
    while (r !== r1 || c !== c1) { r += dr; c += dc; out.push([r, c]); }
  }
  return out;
}

const prompt = () => [
  { s: PERFIL.usuario + "@etl", cor: "ok" },
  { s: ":", cor: "muted" },
  { s: "~$", cor: "accent" },
  { s: " ", cor: "fg" },
];
const nomePipeline = (cfg) => cfg.comando.trim().split(/\s+/).pop();
function cabecalho(tipo, cfg, ts) {
  const segs = [{ s: `[${ts}] `, cor: "muted" }, { s: "iniciando pipeline", cor: "fg" }];
  if (tipo === "largo") {
    segs.push({ s: ` "${nomePipeline(cfg)}"`, cor: "accent" });
    segs.push({ s: ` · ${cfg.fontes.slice(0, 3).length} fontes · ${cfg.etapas.length} etapas`, cor: "muted" });
  }
  return segs;
}
function linhaFinal(tipo, cfg, seg) {
  const segs = [{ s: "concluído", cor: "ok" }, { s: ` em ${seg}s`, cor: "muted" }];
  if (tipo === "largo") segs.push({ s: ` · abrindo ${cfg.destino}`, cor: "muted" });
  return segs;
}
function mensagem(nome, i, cfg) {
  const n = cfg.linhas[i] ?? 0;
  const ant = i > 0 ? (cfg.linhas[i - 1] ?? n) : n;
  if (nome === "EXTRACT") return [`${cfg.fontes.slice(0, 3).length} fontes lidas`, `${fmt(n)} linhas`];
  if (nome === "TRANSFORM") return ["tipos, limpeza e dedup", ant > n ? `${fmt(n)} linhas (-${fmt(ant - n)})` : `${fmt(n)} linhas`];
  if (nome === "LOAD") return [`gravado em ${cfg.destino}`, `${fmt(n)} linhas`];
  return ["etapa concluída", `${fmt(n)} linhas`];
}
function linhaLog(nome, i, cfg, ts, largura) {
  const [msg, res] = mensagem(nome, i, cfg);
  const cab = `[${ts}] `, et = nome.toLowerCase().padEnd(11);
  const pontos = Math.max(3, largura - cab.length - et.length - msg.length - res.length - 2);
  return [
    { s: cab, cor: "muted" }, { s: et, cor: "accent" }, { s: msg, cor: "fg" },
    { s: " " + ".".repeat(pontos) + " ", cor: "muted" }, { s: res, cor: "ok" },
  ];
}
const contFinal = (cfg, i, unidade) => (unidade ? `${fmt(cfg.linhas[i] ?? 0)} linhas` : fmt(cfg.linhas[i] ?? 0));

/* Layout largo (telas a partir de ~640px): fontes → caixas lado a lado → destino */
function layoutLargo(cfg) {
  const fontes = cfg.fontes.slice(0, 3), etapas = cfg.etapas;
  const BW = 17, BH = 5, SETA = 6, R0 = 4, MEIO = R0 + 2;
  const sw = Math.max(...fontes.map((f) => f.length));
  const jc = sw + 4, bx0 = jc + 5;
  const xs = etapas.map((_, i) => bx0 + i * (BW + SETA));
  const fimCx = xs[xs.length - 1] + BW - 1;
  const destC = fimCx + SETA + 2;
  const rLog = R0 + BH + 1, rBar = rLog + etapas.length + 1, rFim = rBar + 2;
  const logW = 72;
  const cols = Math.max(
    destC + cfg.destino.length, logW, 11 + 1 + 40 + 7,
    comprimento(prompt()) + cfg.comando.length + 1,
    comprimento(cabecalho("largo", cfg, "00:00:00")),
    comprimento(linhaFinal("largo", cfg, "00,0")) + 2
  );
  const rows = rFim + 1;
  const g = grade(rows, cols);

  const rf = fontes.length === 1 ? [MEIO] : fontes.length === 2 ? [R0 + 1, R0 + 3] : [R0, MEIO, R0 + 4];
  const rotulos = [], inicios = [], fan = [];
  rf.forEach((r, k) => {
    g.h(r, sw + 1, jc - 1);
    rotulos.push({ r, c: sw - fontes[k].length, s: fontes[k] });
    inicios.push([r, sw + 1]);
    fan.push(trilha([[r, sw + 1], [r, jc], [MEIO, jc], [MEIO, bx0 - 1]]));
  });
  const topo = Math.min(MEIO, ...rf), base = Math.max(MEIO, ...rf);
  for (let r = topo; r <= base; r++) {
    let d = "";
    if (rf.includes(r)) d += "L";
    if (r === MEIO) d += "R";
    if (r > topo) d += "U";
    if (r < base) d += "D";
    g.set(r, jc, charDe(d));
  }
  g.h(MEIO, jc + 1, bx0 - 2);
  g.set(MEIO, bx0 - 1, "►");

  const caminhos = [fan];
  const caixas = xs.map((x, i) => {
    const b = g.caixa(R0, x, BW, BH);
    const nome = etapas[i], meio = x + Math.floor(BW / 2), fim = contFinal(cfg, i, true);
    const borda = x + BW - 1;
    g.set(MEIO, borda, "├");
    g.h(MEIO, borda + 1, borda + SETA - 1);
    g.set(MEIO, borda + SETA, "►");
    caminhos.push([trilha([[MEIO, borda + 1], [MEIO, borda + SETA]])]);
    return {
      ...b, nome,
      titulo: { r: R0 + 1, c: x + Math.floor((BW - nome.length) / 2) },
      status: { r: MEIO, c: meio, cOk: meio - 1 },
      cont: { r: R0 + 3, c: x + Math.floor((BW - fim.length) / 2), unidade: true },
    };
  });
  return finalizar({
    tipo: "largo", rows, cols, g, rotulos, inicios, caixas, caminhos,
    destino: { r: MEIO, c: destC, s: cfg.destino, apos: [MEIO, fimCx + SETA] },
    rHeader: 2, rLog, logW, rBar, rFim, barra: { c: 0, prefixo: "carregando ", w: 40 },
  });
}

/* Layout estreito (celular): fontes no topo → caixas empilhadas → destino */
function layoutEstreito(cfg) {
  const fontes = cfg.fontes.slice(0, 3), etapas = cfg.etapas;
  const BW = 17, BH = 3, GAP = 3;
  const total = fontes.reduce((s, f) => s + f.length, 0) + GAP * (fontes.length - 1);
  let ini = Math.floor(BW / 2) - Math.floor(total / 2);
  const off = Math.max(0, -ini);
  ini += off;
  const cx = Math.floor(BW / 2) + off, bx = cx - Math.floor(BW / 2);
  const rFontes = 3, rJ = 4;
  const rotulos = [], centros = [];
  let c = ini;
  fontes.forEach((f) => {
    rotulos.push({ r: rFontes, c, s: f });
    centros.push(c + Math.floor((f.length - 1) / 2));
    c += f.length + GAP;
  });
  const rDest = 6 + etapas.length * (BH + 2);
  const rBar = rDest + 2, rFim = rBar + 1;
  const contW = Math.max(...etapas.map((_, i) => contFinal(cfg, i, false).length));
  const cols = Math.max(
    comprimento(prompt()) + cfg.comando.length + 1,
    comprimento(cabecalho("estreito", cfg, "00:00:00")),
    comprimento(linhaFinal("estreito", cfg, "00,0")) + 2,
    bx + BW + 4 + contW, c - GAP, cx + cfg.destino.length, 24
  );
  const rows = rFim + 1;
  const g = grade(rows, cols);

  const cMin = Math.min(cx, ...centros), cMax = Math.max(cx, ...centros);
  for (let k = cMin; k <= cMax; k++) {
    let d = "";
    if (k > cMin) d += "L";
    if (k < cMax) d += "R";
    if (centros.includes(k)) d += "U";
    if (k === cx) d += "D";
    g.set(rJ, k, charDe(d));
  }
  g.set(rJ + 1, cx, "▼");
  const inicios = centros.map((k) => [rJ, k]);
  const fan = centros.map((k) => trilha([[rJ, k], [rJ, cx], [rJ + 1, cx]]));

  const caminhos = [fan];
  const caixas = etapas.map((nome, i) => {
    const r = 6 + i * (BH + 2);
    const b = g.caixa(r, bx, BW, BH);
    g.set(r + BH - 1, cx, "┬");
    g.set(r + BH, cx, "│");
    g.set(r + BH + 1, cx, "▼");
    caminhos.push([trilha([[r + BH, cx], [r + BH + 1, cx]])]);
    return {
      ...b, nome,
      titulo: { r: r + 1, c: bx + Math.floor((BW - nome.length) / 2) },
      status: { r: r + 1, c: bx + BW + 1, cOk: bx + BW + 1 },
      cont: { r: r + 1, c: bx + BW + 4, unidade: false },
    };
  });
  return finalizar({
    tipo: "estreito", rows, cols, g, rotulos, inicios, caixas, caminhos,
    destino: { r: rDest, c: cx - Math.floor((cfg.destino.length - 1) / 2), s: cfg.destino, apos: [rDest - 1, cx] },
    rHeader: 1, rLog: null, logW: 0, rBar, rFim, barra: { c: 0, prefixo: "", w: cols - 7 },
  });
}

// lista as células de linha e marca quais pertencem à borda de cada caixa
function finalizar(L) {
  const celulas = [];
  for (let r = 0; r < L.rows; r++) {
    for (let c = 0; c < L.cols; c++) {
      const ch = L.g.a[r][c];
      if (!LIG[ch]) continue;
      let dono = -1;
      L.caixas.forEach((b, i) => {
        const horiz = (r === b.r || r === b.r + b.h - 1) && c >= b.c && c <= b.c + b.w - 1;
        const vert = r > b.r && r < b.r + b.h - 1 && (c === b.c || c === b.c + b.w - 1);
        if (horiz || vert) dono = i;
      });
      celulas.push({ r, c, ch, dirs: LIG[ch], dono });
    }
  }
  L.celulas = celulas;
  return L;
}

// distância de cada célula de linha até a fonte mais próxima (busca em largura)
function distancias(L) {
  const { rows, cols } = L, a = L.g.a;
  const dist = Array.from({ length: rows }, () => Array(cols).fill(-1));
  const fila = [];
  L.inicios.forEach(([r, c]) => { if (LIG[a[r][c]] && dist[r][c] < 0) { dist[r][c] = 0; fila.push([r, c]); } });
  const viz = [[-1, 0, "U", "D"], [1, 0, "D", "U"], [0, -1, "L", "R"], [0, 1, "R", "L"]];
  let max = 0;
  for (let i = 0; i < fila.length; i++) {
    const [r, c] = fila[i], da = LIG[a[r][c]];
    for (const [dr, dc, ida, volta] of viz) {
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || dist[nr][nc] >= 0) continue;
      const db = LIG[a[nr][nc]];
      if (!db || (!da.includes(ida) && !db.includes(volta))) continue;
      dist[nr][nc] = dist[r][c] + 1;
      max = Math.max(max, dist[nr][nc]);
      fila.push([nr, nc]);
    }
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (LIG[a[r][c]] && dist[r][c] < 0) dist[r][c] = max;
  return { dist, max };
}

// linha do tempo da abertura, em milissegundos
function plano(L, cfg, base) {
  const P = {};
  P.tDigita = 220; P.msTecla = 26;
  P.tEnter = P.tDigita + cfg.comando.length * P.msTecla + 180;
  P.cabecalho = cabecalho(L.tipo, cfg, hhmmss(base + P.tEnter));
  P.tDesenho = P.tEnter + 120;
  P.tBFS = P.tDesenho + 70;
  const { dist, max } = distancias(L);
  P.msCel = Math.min(14, 640 / Math.max(1, max));
  const rv = (r, c) => P.tBFS + dist[r][c] * P.msCel;
  P.revela = L.celulas.map((k) => rv(k.r, k.c));
  P.msTitulo = 14;
  P.titulos = L.caixas.map((b, i) => {
    let fim = 0;
    L.celulas.forEach((k, j) => { if (k.dono === i) fim = Math.max(fim, P.revela[j]); });
    return fim + 40;
  });
  P.tDest = rv(L.destino.apos[0], L.destino.apos[1]) + 40;
  P.tDesenhado = Math.max(
    P.tBFS + max * P.msCel,
    P.tDest + L.destino.s.length * P.msTitulo,
    ...P.titulos.map((t, i) => t + L.caixas[i].nome.length * P.msTitulo)
  );
  P.tBarra = P.tDesenhado + 60;
  P.ACT = 400;
  const npk = 3, gap = L.tipo === "largo" ? 2 : 1;
  let s = P.tDesenhado + 160;
  P.transf = []; P.etapas = [];
  L.caminhos.forEach((paths, k) => {
    const TX = k === 0 ? 340 : 240;
    const ps = paths.map((cells) => ({ cells, ms: TX / (cells.length + (npk - 1) * gap) }));
    const chegada = s + Math.min(...ps.map((p) => p.cells.length * p.ms));
    P.transf.push({ s, ps, gap, npk });
    if (k < L.caixas.length) { P.etapas.push({ A: chegada, D: chegada + P.ACT }); s = chegada + P.ACT; }
    else P.tDestino = chegada;
  });
  P.logs = L.rLog == null ? [] : L.caixas.map((b, i) => linhaLog(b.nome, i, cfg, hhmmss(base + P.etapas[i].D), L.logW));
  P.tFim = P.tDestino + 180;
  P.fimSegs = linhaFinal(L.tipo, cfg, (P.tFim / 1000).toFixed(1).replace(".", ","));
  P.msFim = 12;
  P.tSaida = P.tFim + comprimento(P.fimSegs) * P.msFim + 520;
  const n = P.etapas.length;
  P.marcos = [[P.tBarra, 0.04], [P.etapas[0].A, 0.1], ...P.etapas.map((e, i) => [e.D, 0.1 + (0.8 * (i + 1)) / n]), [P.tDestino, 1]];
  return P;
}

function progresso(m, t) {
  if (t <= m[0][0]) return m[0][1];
  for (let i = 1; i < m.length; i++) {
    if (t < m[i][0]) {
      const [ta, pa] = m[i - 1], [tb, pb] = m[i];
      return pa + ((pb - pa) * (t - ta)) / Math.max(1, tb - ta);
    }
  }
  return 1;
}

function iniciarIntro({ canvas, area, tamanho, aoTerminar }) {
  const ctx = canvas.getContext("2d");
  if (!ctx) { aoTerminar(); return { parar() {} }; }
  const cfg = INTRO;
  let cores = lerCores(), razao = 0.6, geo = null, raf = 0, t0 = null, base = Date.now();
  let parado = false, terminou = false, espera = 0, estatico = 0;
  const terminar = () => { if (!terminou) { terminou = true; aoTerminar(); } };

  function medir() {
    try {
      ctx.font = `400 100px ${FAMILIA}`;
      const w = ctx.measureText("0123456789").width / 1000;
      if (w > 0.35 && w < 0.9) razao = w;
    } catch (e) {}
  }

  // escolhe o layout que cabe na tela com a maior fonte possível
  function montar() {
    const aw = area.clientWidth, ah = area.clientHeight;
    if (!aw || !ah) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const caber = (L) => Math.min(15, aw / (L.cols * razao), ah / (L.rows * LH));
    let L = layoutLargo(cfg), fs = caber(L);
    if (fs < 11) { L = layoutEstreito(cfg); fs = Math.max(8, caber(L)); }
    fs = Math.floor(fs * 4) / 4;
    const P = geo && geo.L.tipo === L.tipo ? geo.P : plano(L, cfg, base);
    const fsDev = fs * dpr, cw = razao * fsDev, ch = Math.round(fs * LH * dpr);
    const W = Math.ceil(L.cols * cw), H = L.rows * ch;
    canvas.width = W; canvas.height = H;
    canvas.style.width = W / dpr + "px";
    canvas.style.height = H / dpr + "px";
    geo = { L, P, fsDev, cw, ch, W, H, lw: Math.max(1, Math.round(fsDev / 13)) };
    if (tamanho) tamanho.textContent = `${L.cols}×${L.rows}`;
  }

  function quadro(t) {
    const { L, P, fsDev, cw, ch, W, H, lw } = geo;
    const K = cores;
    const X = (c) => Math.round(c * cw), Y = (r) => r * ch;
    ctx.fillStyle = K.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    let pesoAtual = 0;
    const fonte = (p) => { if (p !== pesoAtual) { ctx.font = `${p} ${fsDev}px ${FAMILIA}`; pesoAtual = p; } };
    const escrever = (r, c, s, cor, p = 400) => {
      if (!s) return;
      fonte(p);
      ctx.fillStyle = cor;
      ctx.fillText(s, X(c), Y(r) + ch / 2 + fsDev * 0.04);
    };
    // escreve segmentos coloridos, revelando uma letra a cada "ms" a partir de "inicio"
    const digitar = (r, c, segs, inicio, ms) => {
      if (t < inicio) return null;
      let n = ms > 0 ? Math.floor((t - inicio) / ms) : Infinity, col = c;
      for (const sg of segs) {
        if (n <= 0) break;
        const parte = sg.s.slice(0, n);
        escrever(r, col, parte, K[sg.cor] || K.fg, sg.peso || 400);
        col += parte.length;
        n -= parte.length;
      }
      return { col, completo: col - c >= comprimento(segs) };
    };
    const cursor = (r, c, piscar) => {
      if (piscar && Math.floor(t / 530) % 2) return;
      ctx.fillStyle = K.accent;
      ctx.fillRect(X(c), Y(r) + Math.round(ch * 0.17), Math.max(1, X(c + 1) - X(c) - 1), Math.round(ch * 0.66));
    };
    const corEtapa = (i) => {
      const e = P.etapas[i];
      return t < e.A ? K.muted : t < e.D ? K.accent : K.ok;
    };
    // caracteres de caixa viram retângulos alinhados aos pixels do aparelho
    const celula = (k, cor) => {
      const x0 = X(k.c), x1 = X(k.c + 1), y0 = Y(k.r), y1 = Y(k.r + 1);
      const hx = x0 + Math.floor((x1 - x0 - lw) / 2), hy = y0 + Math.floor((y1 - y0 - lw) / 2);
      ctx.fillStyle = cor;
      if (k.ch === "►") {
        const a = Math.max(2, Math.round((x1 - x0) * 0.42)), cy = hy + lw / 2;
        ctx.beginPath(); ctx.moveTo(x0, cy - a); ctx.lineTo(x1, cy); ctx.lineTo(x0, cy + a); ctx.closePath(); ctx.fill();
        return;
      }
      if (k.ch === "▼") {
        const topo = y0 + Math.round((y1 - y0) * 0.28), ponta = y1 - Math.round((y1 - y0) * 0.1);
        const a = Math.max(2, Math.round(Math.min((x1 - x0) * 0.45, (ponta - topo) * 0.62))), cx = hx + lw / 2;
        ctx.fillRect(hx, y0, lw, topo - y0 + 1);
        ctx.beginPath(); ctx.moveTo(cx - a, topo); ctx.lineTo(cx + a, topo); ctx.lineTo(cx, ponta); ctx.closePath(); ctx.fill();
        return;
      }
      const d = k.dirs;
      if (d.includes("L")) ctx.fillRect(x0, hy, hx + lw - x0, lw);
      if (d.includes("R")) ctx.fillRect(hx, hy, x1 - hx, lw);
      if (d.includes("U")) ctx.fillRect(hx, y0, lw, hy + lw - y0);
      if (d.includes("D")) ctx.fillRect(hx, hy, lw, y1 - hy);
    };

    // 1. prompt e comando
    const fimPrompt = digitar(0, 0, prompt(), 0, 0).col;
    const cmd = digitar(0, fimPrompt, [{ s: cfg.comando, cor: "fg" }], P.tDigita, P.msTecla);
    if (t < P.tEnter) cursor(0, cmd ? cmd.col : fimPrompt, !(cmd && !cmd.completo));
    digitar(L.rHeader, 0, P.cabecalho, P.tEnter, 0);

    // 2. fontes e traço do diagrama
    L.rotulos.forEach((rt) => digitar(rt.r, rt.c, [{ s: rt.s, cor: "fg" }], P.tDesenho, 22));
    for (let i = 0; i < L.celulas.length; i++) {
      const rv = P.revela[i];
      if (t < rv) continue;
      const k = L.celulas[i], idade = t - rv;
      const cor = idade < 80 ? K.accent : idade < 200 ? K.fg : k.dono >= 0 ? corEtapa(k.dono) : K.muted;
      celula(k, cor);
    }

    // 3. conteúdo das caixas: nome, spinner, contador de linhas
    L.caixas.forEach((b, i) => {
      const e = P.etapas[i], est = t < e.A ? 0 : t < e.D ? 1 : 2;
      digitar(b.titulo.r, b.titulo.c, [{ s: b.nome, cor: est === 1 ? "accent" : "fg", peso: 600 }], P.titulos[i], P.msTitulo);
      if (est === 1) escrever(b.status.r, b.status.c, "|/-\\"[Math.floor((t - e.A) / 80) % 4], K.accent);
      if (est === 2) escrever(b.status.r, b.status.cOk, "ok", K.ok);
      if (est >= 1) {
        const n = cfg.linhas[i] ?? 0;
        const v = est === 2 ? n : Math.round(n * suave(Math.min(1, (t - e.A) / P.ACT)));
        const txt = b.cont.unidade ? `${fmt(v)} linhas` : fmt(v);
        escrever(b.cont.r, b.cont.c, txt.padStart(contFinal(cfg, i, b.cont.unidade).length), est === 2 ? K.fg : K.muted);
      }
    });

    // 4. pacotes de dados andando pelas setas
    const sq = Math.max(2, Math.round(Math.min(cw, ch) * 0.52));
    P.transf.forEach((tr) => {
      if (t < tr.s) return;
      tr.ps.forEach((p) => {
        for (let j = 0; j < tr.npk; j++) {
          const idx = Math.floor((t - tr.s) / p.ms - j * tr.gap);
          if (idx < 0 || idx >= p.cells.length) continue;
          const [r, c] = p.cells[idx];
          const mx = Math.round((X(c) + X(c + 1) - sq) / 2), my = Math.round((Y(r) + Y(r + 1) - sq) / 2);
          ctx.fillStyle = K.bg; ctx.fillRect(mx - lw, my - lw, sq + 2 * lw, sq + 2 * lw);
          ctx.fillStyle = K.accent; ctx.fillRect(mx, my, sq, sq);
        }
      });
    });

    // 5. destino
    const chegou = t >= P.tDestino;
    digitar(L.destino.r, L.destino.c, [{ s: L.destino.s, cor: chegou ? "accent" : "muted", peso: chegou ? 600 : 400 }], P.tDest, P.msTitulo);

    // 6. logs de cada etapa (só no layout largo)
    if (L.rLog != null) P.etapas.forEach((e, i) => { if (t >= e.D) digitar(L.rLog + i, 0, P.logs[i], e.D, 0); });

    // 7. barra de progresso
    if (t >= P.tBarra) {
      const p = progresso(P.marcos, t), B = L.barra;
      let c = B.c;
      if (B.prefixo) { escrever(L.rBar, c, B.prefixo, K.muted); c += B.prefixo.length; }
      escrever(L.rBar, c, "[", K.muted);
      const cheios = Math.floor(p * B.w + 1e-6);
      const vao = Math.max(1, Math.round(cw * 0.14)), mg = Math.round(ch * 0.27);
      for (let k = 0; k < B.w; k++) {
        const x0 = X(c + 1 + k), x1 = X(c + 2 + k);
        ctx.fillStyle = k < cheios ? (p >= 1 ? K.ok : K.accent) : K.line;
        ctx.fillRect(x0 + Math.floor(vao / 2), Y(L.rBar) + mg, x1 - x0 - vao, ch - 2 * mg);
      }
      escrever(L.rBar, c + 1 + B.w, "]", K.muted);
      escrever(L.rBar, c + 3 + B.w, (Math.floor(p * 100) + "%").padStart(4), p >= 1 ? K.ok : K.fg);
    }

    // 8. linha final
    const fim = digitar(L.rFim, 0, P.fimSegs, P.tFim, P.msFim);
    if (fim && fim.completo) cursor(L.rFim, fim.col + 1, true);
  }

  function passo(agora) {
    if (parado) return;
    if (t0 === null) t0 = agora;
    const t = agora - t0;
    try { if (geo) quadro(t); } catch (e) { console.error(e); terminar(); return; }
    if (geo && t >= geo.P.tSaida) terminar();
    raf = requestAnimationFrame(passo);
  }

  const redesenharEstatico = () => { if (SEM_MOVIMENTO && geo) quadro(geo.P.tSaida); };
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => { montar(); redesenharEstatico(); }) : null;
  const tema = () => { cores = lerCores(); redesenharEstatico(); };
  let mq = null, mo = null;
  try { mq = window.matchMedia("(prefers-color-scheme: dark)"); mq.addEventListener("change", tema); } catch (e) { mq = null; }
  try { mo = new MutationObserver(tema); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); } catch (e) { mo = null; }

  // espera a fonte carregar (no máximo 1,5 s) para medir a grade com a fonte certa
  const fontes = document.fonts && document.fonts.load
    ? Promise.all([document.fonts.load('400 16px "IBM Plex Mono"'), document.fonts.load('600 16px "IBM Plex Mono"')]).catch(() => {})
    : Promise.resolve();
  Promise.race([fontes, new Promise((r) => { espera = setTimeout(r, 1500); })]).then(() => {
    if (parado) return;
    clearTimeout(espera);
    try {
      medir();
      base = Date.now();
      montar();
    } catch (e) { console.error(e); terminar(); return; }
    if (!geo) { terminar(); return; }
    if (ro) ro.observe(area);
    if (SEM_MOVIMENTO) { quadro(geo.P.tSaida); estatico = setTimeout(terminar, 1500); }
    else raf = requestAnimationFrame(passo);
  });

  return {
    parar() {
      parado = true;
      cancelAnimationFrame(raf);
      clearTimeout(espera);
      clearTimeout(estatico);
      if (ro) ro.disconnect();
      if (mq) mq.removeEventListener("change", tema);
      if (mo) mo.disconnect();
    },
  };
}

export function Intro({ saindo, aoSair, aoFim }) {
  const area = useRef(null), tela = useRef(null), tamanho = useRef(null);
  const foi = useRef(false);
  const sairRef = useRef(aoSair);
  sairRef.current = aoSair;
  const sair = useCallback(() => {
    if (foi.current) return;
    foi.current = true;
    sairRef.current();
  }, []);

  useEffect(() => {
    let motor = null;
    try {
      motor = iniciarIntro({ canvas: tela.current, area: area.current, tamanho: tamanho.current, aoTerminar: sair });
    } catch (e) { console.error(e); sair(); }
    const seguranca = setTimeout(sair, 15000); // nunca deixa a abertura presa na tela
    return () => { clearTimeout(seguranca); if (motor) motor.parar(); };
  }, []);

  // qualquer tecla, clique, toque ou rolagem pula a abertura
  useEffect(() => {
    const tecla = (e) => {
      if (foi.current || ["Shift", "Control", "Alt", "Meta", "CapsLock", "Fn"].includes(e.key)) return;
      if (!e.ctrlKey && !e.metaKey && !e.altKey) e.preventDefault();
      sair();
    };
    window.addEventListener("keydown", tecla);
    window.addEventListener("wheel", sair, { passive: true });
    return () => { window.removeEventListener("keydown", tecla); window.removeEventListener("wheel", sair); };
  }, []);

  useEffect(() => {
    if (!saindo) return;
    const id = setTimeout(aoFim, SEM_MOVIMENTO ? 0 : 640);
    return () => clearTimeout(id);
  }, [saindo]);

  return (
    <div className={"intro" + (saindo ? " saindo" : "")} onClick={sair}>
      <div className="intro-topo" aria-hidden="true">
        <span><b>{PERFIL.usuario}</b>@etl: ~</span>
        <span ref={tamanho}></span>
      </div>
      <div className="intro-area" ref={area}>
        <canvas ref={tela} aria-hidden="true"></canvas>
      </div>
      <p className="sr" role="status">Carregando o portfólio de {PERFIL.nome}.</p>
      <button type="button" id="pular-intro" className="pular" onClick={sair}>
        <span className="tecla">pressione qualquer tecla para pular</span>
        <span className="toque">toque para pular</span>
      </button>
    </div>
  );
}
