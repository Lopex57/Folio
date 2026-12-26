import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import PROJETOS from "virtual:projetos";
import { PERFIL, STACK } from "./config.js";
import { MOSTRAR_INTRO, SECOES, SEM_MOVIMENTO, VEL_CMD, VEL_NOME } from "./ambiente.js";
import { Intro } from "./abertura.jsx";

/* Agenda as animações de entrada. O que já aparece na tela ao abrir a página
   anima em sequência quando a abertura termina; o resto espera a rolagem e anima
   quando entra na tela, sempre de cima para baixo. */
const Cena = (() => {
  const alvos = new Map();
  const inicial = [];
  let iniciando = true;

  const agendar = (lote) => {
    lote.sort((a, b) => (a.top - b.top) || (a.left - b.left));
    let t = 0;
    for (const item of lote) { item.cb(Math.min(t, 2400)); t += item.dur; }
  };

  const io = !SEM_MOVIMENTO && "IntersectionObserver" in window
    ? new IntersectionObserver((entradas) => {
        const lote = [];
        for (const e of entradas) {
          if (!e.isIntersecting) continue;
          const alvo = alvos.get(e.target);
          if (!alvo) continue;
          alvos.delete(e.target);
          io.unobserve(e.target);
          lote.push({ dur: alvo.dur, cb: alvo.cb, top: e.boundingClientRect.top, left: e.boundingClientRect.left });
        }
        if (lote.length) agendar(lote);
      }, { rootMargin: "0px 0px -6% 0px" })
    : null;

  return {
    registrar(el, dur, cb) {
      if (!io) { cb(null); return () => {}; }
      const r = el.getBoundingClientRect();
      if (iniciando && r.top < window.innerHeight && r.bottom > 0) {
        inicial.push({ dur, cb, top: r.top, left: r.left });
        return () => {};
      }
      alvos.set(el, { dur, cb });
      io.observe(el);
      return () => { alvos.delete(el); io.unobserve(el); };
    },
    iniciar() {
      if (!iniciando) return;
      iniciando = false;
      agendar(inicial.splice(0));
    },
  };
})();

function useRevelar(dur = 90) {
  const ref = useRef(null);
  const [estado, setEstado] = useState({ fase: "pre", delay: 0 });
  useLayoutEffect(() => {
    if (!ref.current) return;
    return Cena.registrar(ref.current, dur, (d) =>
      setEstado(d === null ? { fase: "fixo", delay: 0 } : { fase: "in", delay: Math.round(d) })
    );
  }, []);
  return [ref, estado.fase, estado.delay];
}

/* Bloco que aparece suavemente ao entrar na tela */
function Rv({ as: Tag = "div", className = "", dur = 90, style, children, ...resto }) {
  const [ref, fase, delay] = useRevelar(dur);
  return (
    <Tag ref={ref} className={`rv ${fase} ${className}`.trim()} style={{ ...style, "--delay": delay + "ms" }} {...resto}>
      {children}
    </Tag>
  );
}

/* Prompt que digita o próprio comando quando a seção entra na tela */
function Linha({ cmd }) {
  const [ref, fase, delay] = useRevelar(120 + cmd.length * VEL_CMD + 80);
  const [n, setN] = useState(0);
  const [pronto, setPronto] = useState(false);
  useEffect(() => {
    if (fase !== "in") return;
    const total = cmd.length;
    let i = 0;
    let timer = setTimeout(function passo() {
      i += 1;
      setN(i);
      timer = i < total ? setTimeout(passo, VEL_CMD) : setTimeout(() => setPronto(true), 80);
    }, delay + 120);
    return () => clearTimeout(timer);
  }, [fase]);
  const completo = pronto || fase === "fixo";
  return (
    <p ref={ref} className={"linha " + fase} style={{ "--delay": delay + "ms" }}>
      <span className="u">{PERFIL.usuario}@etl</span>:<span className="p">~$</span>{" "}
      <span className="c" aria-hidden="true">{completo ? cmd : cmd.slice(0, n)}</span>
      {fase === "in" && !completo && <span className="caret" aria-hidden="true"></span>}
      <span className="sr">{cmd}</span>
    </p>
  );
}

/* Nome em fonte pixelada, digitado letra por letra */
function Nome() {
  const texto = PERFIL.nome;
  const [ref, fase, delay] = useRevelar(texto.length * VEL_NOME + 120);
  const palavras = texto.split(" ");
  const partes = [];
  let i = 0;
  palavras.forEach((palavra, w) => {
    if (w > 0) {
      const k = i++;
      partes.push(<span key={"esp" + k} className="ch" style={{ "--i": k }}>{" "}</span>);
    }
    const letras = [];
    for (const c of palavra) {
      const k = i++;
      letras.push(<span key={k} className="ch" style={{ "--i": k }}>{c}</span>);
    }
    if (w === palavras.length - 1) letras.push(<span key="cursor" className="cursor"></span>);
    partes.push(<span key={"p" + w} className="palavra">{letras}</span>);
  });
  return (
    <h1
      ref={ref}
      className={"nome " + fase}
      aria-label={texto}
      style={{ "--delay": delay + "ms", "--vel": VEL_NOME + "ms", "--fim": delay + texto.length * VEL_NOME + "ms" }}
    >
      <span aria-hidden="true">{partes}</span>
    </h1>
  );
}

function Hero() {
  return (
    <section className="hero" id="sobre">
      <Linha cmd="whoami" />
      <Nome />
      <Rv as="p" className="role">{PERFIL.cargo}</Rv>
      <Rv as="p" className="lead">{PERFIL.resumo}</Rv>
      <Rv className="flow" dur={120} role="group" aria-label="Etapas de um pipeline ETL: extract, transform, load">
        <span className="n" style={{ "--k": 0 }}>extract</span>
        <span className="seta" style={{ "--k": 0 }} aria-hidden="true">→</span>
        <span className="n" style={{ "--k": 1 }}>transform</span>
        <span className="seta" style={{ "--k": 1 }} aria-hidden="true">→</span>
        <span className="n fim" style={{ "--k": 2 }}>load</span>
      </Rv>
    </section>
  );
}

/* O vídeo só é carregado do YouTube depois do clique */
function Video({ v, projeto }) {
  const [aberto, setAberto] = useState(false);
  const titulo = v.titulo || "vídeo do projeto";
  return (
    <figure className="video">
      <div className="video-tela">
        {aberto ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0`}
            title={`${titulo} (${projeto})`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
          ></iframe>
        ) : (
          <button type="button" onClick={() => setAberto(true)} aria-label={`Assistir: ${titulo} (${projeto})`}>
            <span className="play" aria-hidden="true"></span>
            <span><span className="cifrao">$</span> play {projeto}</span>
          </button>
        )}
      </div>
      <figcaption>
        <span>{titulo}</span>
        <a href={`https://www.youtube.com/watch?v=${v.id}`} target="_blank" rel="noopener">abrir no YouTube ↗</a>
      </figcaption>
    </figure>
  );
}

function Projeto({ p }) {
  const wip = p.status === "em construção";
  return (
    <Rv as="article" className="proj" dur={110}>
      <div className="proj-head">
        <h3>{p.nome}{p.exemplo && <span className="example">exemplo</span>}</h3>
        <span className={"status" + (wip ? " wip" : "")}><i></i>{p.status}</span>
      </div>
      <p>{p.descricao}</p>
      <div className="pipe">
        <div style={{ "--k": 0 }}><span className="k">extract</span>{p.extracao}</div>
        <div style={{ "--k": 1 }}><span className="k">transform</span>{p.transformacao}</div>
        <div style={{ "--k": 2 }}><span className="k">load</span>{p.carga}</div>
      </div>
      {p.videos.length > 0 && (
        <div className="videos">{p.videos.map(v => <Video key={v.id} v={v} projeto={p.nome} />)}</div>
      )}
      {(p.agenda || p.volume) && <div className="meta">
        {p.agenda && <span>agenda <b>{p.agenda}</b></span>}
        {p.volume && <span>volume <b>{p.volume}</b></span>}
      </div>}
      <div className="tags">{p.tecnologias.map(t => <span key={t}>{t}</span>)}</div>
      {p.codigo && <div className="links"><a href={p.codigo} target="_blank" rel="noopener">repositório ↗</a></div>}
    </Rv>
  );
}

function Projetos() {
  const tags = useMemo(() => ["todos", ...new Set(PROJETOS.flatMap(p => p.tecnologias))], []);
  const [filtro, setFiltro] = useState("todos");
  const lista = filtro === "todos" ? PROJETOS : PROJETOS.filter(p => p.tecnologias.includes(filtro));
  return (
    <section id="projetos">
      <Linha cmd={filtro === "todos" ? "ls projetos/" : `ls projetos/ | grep ${filtro}`} />
      <Rv as="h2">projetos<small>{lista.length} {lista.length === 1 ? "pipeline" : "pipelines"}</small></Rv>
      {PROJETOS.length > 0 && <Rv className="filters" role="group" aria-label="Filtrar por tecnologia">
        {tags.map(t => (
          <button key={t} id={"f-" + t} aria-pressed={filtro === t} onClick={() => setFiltro(t)}>{t}</button>
        ))}
      </Rv>}
      <div className="projects">
        {lista.length ? lista.map(p => <Projeto key={p.nome} p={p} />) : <p className="empty">nenhum projeto publicado ainda.</p>}
      </div>
    </section>
  );
}

function Stack() {
  return (
    <section id="stack">
      <Linha cmd="cat stack.txt" />
      <Rv as="h2">stack</Rv>
      <dl className="stack">
        {STACK.map(s => <Rv key={s.grupo} dur={70}><dt>{s.grupo}</dt><dd>{s.itens}</dd></Rv>)}
      </dl>
    </section>
  );
}

function Contato() {
  const [copiado, setCopiado] = useState(false);
  const ref = useRef(null);
  const copiar = () => {
    const ok = () => { setCopiado(true); setTimeout(() => setCopiado(false), 1600); };
    const selecionar = () => {
      const r = document.createRange(); r.selectNodeContents(ref.current);
      const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
    };
    try { navigator.clipboard.writeText(PERFIL.email).then(ok, selecionar); } catch (e) { selecionar(); }
  };
  return (
    <section id="contato">
      <Linha cmd="cat contato.txt" />
      <Rv as="h2">contato</Rv>
      <div className="contact">
        <Rv className="row">
          <span className="label">email</span>
          <code ref={ref}>{PERFIL.email}</code>
          <button id="copiar-email" onClick={copiar}>{copiado ? "copiado" : "copiar"}</button>
        </Rv>
        <Rv className="row"><span className="label">github</span><a href={PERFIL.github} target="_blank" rel="noopener">{PERFIL.github.replace("https://", "")}</a></Rv>
        <Rv className="row"><span className="label">linkedin</span><a href={PERFIL.linkedin} target="_blank" rel="noopener">{PERFIL.linkedin.replace("https://www.", "")}</a></Rv>
      </div>
    </section>
  );
}

function Cli() {
  const [valor, setValor] = useState("");
  const [saida, setSaida] = useState("digite help para ver os comandos.");
  const rodar = (e) => {
    e.preventDefault();
    const cmd = valor.trim().toLowerCase().replace(/^(cd|cat|ls)\s+/, "").replace(/[\/.]|txt/g, "");
    setValor("");
    if (!cmd) return;
    if (cmd === "help") return setSaida("comandos: " + SECOES.join(", ") + ", clear");
    if (cmd === "clear") return setSaida("");
    const alvo = cmd === "whoami" ? "sobre" : cmd;
    if (SECOES.includes(alvo)) {
      document.getElementById(alvo).scrollIntoView({ behavior: SEM_MOVIMENTO ? "auto" : "smooth" });
      return setSaida("→ " + alvo);
    }
    setSaida(`comando não encontrado: ${valor.trim()}. tente help.`);
  };
  return (
    <Rv className="cli">
      <form onSubmit={rodar}>
        <span className="cifrao" aria-hidden="true">$</span>
        <label htmlFor="cli-input" className="sr">Comando</label>
        <input id="cli-input" value={valor} onChange={e => setValor(e.target.value)} placeholder="projetos" autoComplete="off" spellCheck="false" />
      </form>
      {saida && <div className="out">{saida}</div>}
    </Rv>
  );
}

export function App() {
  const barra = useRef(null);
  const site = useRef(null);
  const [intro, setIntro] = useState(MOSTRAR_INTRO ? "ativa" : "fora");

  // sem abertura, as animações do site começam logo no carregamento
  useLayoutEffect(() => { if (!MOSTRAR_INTRO) Cena.iniciar(); }, []);

  // enquanto a abertura está na tela, o site fica travado e fora do alcance do teclado
  useLayoutEffect(() => {
    const el = site.current, ativa = intro === "ativa";
    if (el) { if (ativa) el.setAttribute("inert", ""); else el.removeAttribute("inert"); }
    document.documentElement.classList.toggle("travado", ativa);
  }, [intro]);

  const aoSair = useCallback(() => { setIntro("saindo"); Cena.iniciar(); }, []);
  const aoFim = useCallback(() => setIntro("fora"), []);

  // linha de progresso no topo, que enche conforme a página desce
  useEffect(() => {
    let quadro = 0;
    const medir = () => {
      quadro = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      if (barra.current) barra.current.style.setProperty("--p", p.toFixed(4));
    };
    const pedir = () => { if (!quadro) quadro = requestAnimationFrame(medir); };
    medir();
    window.addEventListener("scroll", pedir, { passive: true });
    window.addEventListener("resize", pedir);
    return () => {
      window.removeEventListener("scroll", pedir);
      window.removeEventListener("resize", pedir);
      cancelAnimationFrame(quadro);
    };
  }, []);

  return (
    <>
      <div className="site" ref={site}>
        <header className="bar">
          <span className="host"><b>{PERFIL.usuario}</b>@etl:~</span>
          <nav>{SECOES.map(s => <a key={s} href={"#" + s}>{s}</a>)}</nav>
          <span className="progresso" ref={barra} aria-hidden="true"></span>
        </header>
        <main className="shell">
          <Hero />
          <Cli />
          <Projetos />
          <Stack />
          <Contato />
          <Rv as="footer">
            <span>© {new Date().getFullYear()} {PERFIL.nome}</span>
            <span>exit 0</span>
          </Rv>
        </main>
      </div>
      {intro !== "fora" && <Intro saindo={intro === "saindo"} aoSair={aoSair} aoFim={aoFim} />}
    </>
  );
}
