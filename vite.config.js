import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { lerPasta } from "./ler-projetos.js";

const PASTA = fileURLToPath(new URL("./projetos", import.meta.url));
const vercel = JSON.parse(readFileSync(new URL("./vercel.json", import.meta.url), "utf8"));

/* Entrega ao site os projetos já lidos e conferidos */
function projetos() {
  const ID = "\0virtual:projetos";
  return {
    name: "projetos",
    resolveId: (id) => (id === "virtual:projetos" ? ID : null),
    load: (id) => (id === ID ? `export default ${JSON.stringify(lerPasta(PASTA))}` : null),
    configureServer(server) {
      server.watcher.add(PASTA);
      server.watcher.on("all", (_, arquivo) => {
        if (!arquivo.startsWith(PASTA)) return;
        const modulo = server.moduleGraph.getModuleById(ID);
        if (modulo) server.moduleGraph.invalidateModule(modulo);
        server.ws.send({ type: "full-reload" });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), projetos()],
  build: { assetsInlineLimit: 0 },
  // a prévia local usa as mesmas regras de segurança do site publicado
  preview: { headers: Object.fromEntries(vercel.headers[0].headers.map((h) => [h.key, h.value])) },
});
