/* ============================================================
   EDITE AQUI: seus dados, sua stack e a tela de abertura.
   Os projetos ficam na pasta "projetos", um arquivo para cada.
   ============================================================ */
export const PERFIL = {
  nome: "Lucas Oliveira",
  usuario: "lucas",
  cargo: "Engenharia de Dados · Pipelines ETL",
  resumo:
    "Construo pipelines que tiram dados de onde eles nascem, limpam o que precisa ser limpo e entregam tudo pronto para análise. Aqui ficam os projetos de ETL que desenvolvi, com as fontes, as transformações e o destino de cada um.",
  email: "lucasoliveiralopex@gmail.com",
  github: "https://github.com/",
  linkedin: "https://www.linkedin.com/",
};

export const STACK = [
  { grupo: "linguagens", itens: "Python, SQL, JavaScript" },
  { grupo: "orquestração", itens: "Airflow, cron, GitHub Actions" },
  { grupo: "armazenamento", itens: "PostgreSQL, BigQuery, S3" },
  { grupo: "transformação", itens: "pandas, dbt, Spark" },
];

/* Tela de abertura: um terminal que desenha o pipeline antes do site aparecer.
   ativa: false desliga a abertura.
   Para um fluxo ELT, troque a ordem de "etapas" para ["EXTRACT", "LOAD", "TRANSFORM"]. */
export const INTRO = {
  ativa: true,
  comando: "etl run portfolio",
  fontes: ["api", "csv", "sql"],          // até 3 fontes
  etapas: ["EXTRACT", "TRANSFORM", "LOAD"],
  destino: "portfólio",
  linhas: [1284, 1201, 1201],             // contador de linhas de cada etapa
};
