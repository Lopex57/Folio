/* Lê e confere os arquivos da pasta "projetos".
   Se algo estiver errado, a publicação para e o site no ar não muda. */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseDocument } from "yaml";

const TEXTOS = ["nome", "status", "descricao", "extracao", "transformacao", "carga"];
const OPCIONAIS = ["agenda", "volume", "codigo", "ordem", "exemplo"];
const CAMPOS = [...TEXTOS, "tecnologias", ...OPCIONAIS, "videos"];
const STATUS = ["produção", "concluído", "em construção"];

const objeto = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const texto = (v) => typeof v === "string" && v.trim() !== "";

function endereco(v) {
  try {
    const u = new URL(v);
    return u.protocol === "https:" && !u.username && !u.password ? u : null;
  } catch {
    return null;
  }
}

/* Aceita os formatos de endereço do YouTube e devolve só o código do vídeo */
export function codigoDoVideo(v) {
  const u = endereco(v);
  if (!u) return null;
  const host = u.hostname.replace(/^(www|m)\./, "");
  const partes = u.pathname.split("/").filter(Boolean);
  let id = null;
  if (host === "youtu.be") id = partes[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (partes[0] === "watch") id = u.searchParams.get("v");
    else if (["embed", "shorts", "live"].includes(partes[0])) id = partes[1];
  }
  return /^[\w-]{11}$/.test(id || "") ? id : null;
}

export function lerProjeto(conteudo) {
  const erros = [];
  // "failsafe": tudo é lido como texto, sem conversões automáticas
  const doc = parseDocument(conteudo, { schema: "failsafe" });
  if (doc.errors.length) {
    return {
      erros: doc.errors.map((e) => {
        const linha = e.linePos ? ` perto da linha ${e.linePos[0].line}` : "";
        return `o texto está mal formatado${linha}. Confira os espaços do começo da linha, campos repetidos e textos com ": " sem aspas`;
      }),
    };
  }
  let d;
  try { d = doc.toJS(); } catch { return { erros: ["o texto está mal formatado"] }; }
  if (!objeto(d)) return { erros: ["o arquivo está vazio ou fora do modelo"] };

  for (const c of Object.keys(d)) if (!CAMPOS.includes(c)) erros.push(`o campo "${c}" não existe. Campos aceitos: ${CAMPOS.join(", ")}`);
  for (const c of TEXTOS) if (!texto(d[c])) erros.push(`falta preencher "${c}"`);
  for (const c of OPCIONAIS) if (d[c] !== undefined && typeof d[c] !== "string") erros.push(`"${c}" precisa ser um texto simples`);
  if (texto(d.status) && !STATUS.includes(d.status)) erros.push(`"status" precisa ser um destes: ${STATUS.join(", ")}`);

  const tecnologias = d.tecnologias;
  if (!Array.isArray(tecnologias) || !tecnologias.length || !tecnologias.every(texto)) {
    erros.push('"tecnologias" precisa ser uma lista com pelo menos um item, um por linha, começando com "- "');
  }
  if (texto(d.codigo) && !endereco(d.codigo)) erros.push('"codigo" precisa ser um endereço que comece com https://');
  if (texto(d.ordem) && !/^\d+$/.test(d.ordem)) erros.push('"ordem" precisa ser um número inteiro');
  if (texto(d.exemplo) && !["sim", "não"].includes(d.exemplo)) erros.push('"exemplo" precisa ser sim ou não');

  const videos = [];
  if (d.videos !== undefined && d.videos !== "") {
    if (!Array.isArray(d.videos)) erros.push('"videos" precisa ser uma lista, como no modelo');
    else d.videos.forEach((v, i) => {
      const id = objeto(v) && texto(v.endereco) ? codigoDoVideo(v.endereco) : null;
      if (!id) erros.push(`o vídeo ${i + 1} precisa de um "endereco" válido do YouTube`);
      else if (videos.some((x) => x.id === id)) erros.push(`o vídeo ${i + 1} está repetido`);
      else videos.push({ id, titulo: texto(v.titulo) ? v.titulo : "" });
    });
  }
  if (erros.length) return { erros };

  return {
    erros,
    projeto: {
      ...Object.fromEntries(TEXTOS.map((c) => [c, d[c]])),
      agenda: d.agenda || "", volume: d.volume || "", codigo: d.codigo || "",
      tecnologias: [...new Set(tecnologias)], videos, exemplo: d.exemplo === "sim",
      ordem: texto(d.ordem) ? Number(d.ordem) : Number.MAX_SAFE_INTEGER,
    },
  };
}

export function lerPasta(pasta) {
  const problemas = [], projetos = [], nomes = new Map();
  // sem nenhum projeto, o GitHub apaga a pasta: o site continua funcionando
  const arquivos = existsSync(pasta) ? readdirSync(pasta).filter((a) => !a.startsWith("_") && !a.startsWith(".")).sort() : [];
  for (const arquivo of arquivos) {
    if (!/\.ya?ml$/.test(arquivo)) { problemas.push(`projetos/${arquivo}: o nome do arquivo precisa terminar em .yml`); continue; }
    const { erros, projeto } = lerProjeto(readFileSync(join(pasta, arquivo), "utf8"));
    erros.forEach((e) => problemas.push(`projetos/${arquivo}: ${e}`));
    if (!projeto) continue;
    if (nomes.has(projeto.nome)) problemas.push(`projetos/${arquivo}: o nome "${projeto.nome}" já é usado em projetos/${nomes.get(projeto.nome)}`);
    nomes.set(projeto.nome, arquivo);
    projetos.push(projeto);
  }
  if (problemas.length) throw new Error(`\n\nCorrija antes de publicar:\n- ${problemas.join("\n- ")}\n`);
  projetos.sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, "pt-BR"));
  return projetos.map(({ ordem, ...p }) => p);
}
