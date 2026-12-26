# Folio

Site pessoal com meus projetos de ETL, feito em React com visual de terminal.

Ao abrir, a tela desenha um pipeline (extract → transform → load) e depois mostra o site, com as seções sobre, projetos, stack e contato. Cada projeto é um arquivo de texto na pasta [`projetos`](projetos), então dá para adicionar, editar e remover sem mexer no código.

## Índice

- [O que o site tem](#o-que-o-site-tem)
- [Adicionar um projeto](#adicionar-um-projeto)
- [Campos do projeto](#campos-do-projeto)
- [Editar ou remover um projeto](#editar-ou-remover-um-projeto)
- [Adicionar vídeos](#adicionar-vídeos)
- [Se algo estiver errado](#se-algo-estiver-errado)
- [Mudar os textos e a abertura](#mudar-os-textos-e-a-abertura)
- [Publicar o site](#publicar-o-site)
- [Rodar no computador](#rodar-no-computador)
- [Segurança](#segurança)
- [Como o código está organizado](#como-o-código-está-organizado)

## O que o site tem

- **Tela de abertura:** um terminal desenha o pipeline e abre o site. Qualquer tecla, clique, toque ou rolagem pula essa parte. Quem chega por um endereço direto, como `#projetos`, vai direto ao conteúdo.
- **Projetos:** cada um mostra origem, tratamento e destino dos dados, com filtro por tecnologia e vídeos.
- **Linha de comando:** aceita `sobre`, `projetos`, `stack`, `contato`, `whoami`, `help` e `clear`.
- **Adaptação ao aparelho:** funciona no computador e no celular, segue o modo claro ou escuro e respeita a opção de reduzir movimento do sistema.

## Adicionar um projeto

Tudo pode ser feito pelo site do GitHub:

1. Abra [`projetos/_modelo.yml`](projetos/_modelo.yml) e copie o conteúdo.
2. Volte à pasta `projetos`, clique em **Add file** e depois em **Create new file**.
3. Dê um nome terminado em `.yml`, como `meu-projeto.yml`.
4. Cole o modelo, preencha os campos e clique em **Commit changes**.

Exemplo completo:

```yaml
nome: meu-projeto
ordem: 1
status: em construção
descricao: O que o projeto faz, em uma ou duas frases.
extracao: API REST
transformacao: pandas · limpeza
carga: PostgreSQL
agenda: 0 6 * * *
volume: ~10 mil linhas/dia
codigo: https://github.com/Lopex57/meu-projeto
tecnologias:
  - python
  - postgres
```

## Campos do projeto

| Campo | Obrigatório | O que colocar |
| --- | --- | --- |
| `nome` | sim | Nome do projeto. Não pode repetir o de outro. |
| `status` | sim | `produção`, `concluído` ou `em construção` |
| `descricao` | sim | O que o projeto faz |
| `extracao` | sim | De onde vêm os dados |
| `transformacao` | sim | O que é feito com eles |
| `carga` | sim | Para onde eles vão |
| `tecnologias` | sim | Lista com pelo menos um item. Vira o filtro do site. |
| `ordem` | não | Posição na lista: 1 aparece primeiro. Sem ordem, o projeto vai para o fim. |
| `agenda` | não | Quando o pipeline roda, como `0 6 * * *` ou `sob demanda` |
| `volume` | não | Quantidade de dados |
| `codigo` | não | Endereço do repositório, começando com `https://` |
| `videos` | não | Lista de vídeos do YouTube |
| `exemplo` | não | `sim` mostra a etiqueta "exemplo". Apague a linha quando o projeto for real. |

Cuidados ao preencher:

- Os nomes dos campos são sem acento, como `descricao` e `extracao`.
- Se um texto tiver dois-pontos seguidos de espaço (`: `) ou espaço seguido de `#`, coloque o texto inteiro entre aspas.
- Arquivos que começam com `_`, como o modelo, não aparecem no site.

## Editar ou remover um projeto

- **Editar:** abra o arquivo na pasta `projetos`, clique no lápis, faça a mudança e clique em **Commit changes**.
- **Remover:** abra o arquivo, clique nos três pontos, em **Delete file** e confirme em **Commit changes**.

## Adicionar vídeos

1. Envie o vídeo ao YouTube como "público" ou "não listado". Vídeos marcados como "privado" não funcionam no site.
2. Coloque o endereço no arquivo do projeto:

```yaml
videos:
  - titulo: Decisões de arquitetura
    endereco: https://youtu.be/CODIGO_DO_VIDEO
```

Para mais de um vídeo, repita as duas linhas na mesma lista. O título é opcional. O vídeo só é carregado do YouTube depois que a pessoa clica.

## Se algo estiver errado

Os arquivos são conferidos antes de cada publicação. Se houver um erro, a publicação para, a versão que estava no ar continua e a mensagem diz o arquivo e o campo:

```
Corrija antes de publicar:
- projetos/meu-projeto.yml: falta preencher "carga"
```

Na Vercel, a mensagem aparece no registro da publicação que falhou.

## Mudar os textos e a abertura

Ficam em [`src/config.js`](src/config.js):

| Bloco | O que controla |
| --- | --- |
| `PERFIL` | Nome, cargo, resumo, e-mail e endereços do GitHub e do LinkedIn |
| `STACK` | Grupos e itens da seção stack |
| `INTRO` | Comando, fontes, etapas, destino e contadores da abertura |

Para desligar a abertura, use `ativa: false` no bloco `INTRO`.

O título que aparece na aba do navegador fica no [`index.html`](index.html).

## Publicar o site

O repositório já tem a configuração para a [Vercel](https://vercel.com), em [`vercel.json`](vercel.json):

1. Entre na Vercel com a conta do GitHub.
2. Clique em **Add New** e em **Project**, e escolha o repositório `Folio`.
3. Clique em **Deploy**, sem mudar as opções.

Com o repositório conectado, cada mudança no ramo `main` publica o site de novo.

Abrir o `index.html` com dois cliques não funciona, porque o site precisa ser montado antes.

## Rodar no computador

Precisa do [Node.js](https://nodejs.org) 22.

```bash
npm install
npm run dev
```

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Abre o site para edição e atualiza a cada mudança |
| `npm run build` | Confere os projetos e monta o site na pasta `dist` |
| `npm run preview` | Mostra o site montado, com as mesmas regras de segurança da publicação |

## Segurança

- O site não tem banco de dados, senha nem tela de administração. Só quem pode alterar este repositório muda o conteúdo.
- React e fontes fazem parte do próprio site, sem baixar código de terceiros.
- As regras em `vercel.json` bloqueiam conteúdo de fora, menos o reprodutor do YouTube, e impedem que o site seja aberto dentro de outra página.
- Os endereços de código precisam usar `https://`, e os de vídeo precisam ser do YouTube.

Não coloque senhas nem chaves de acesso neste repositório. Tudo que está nos arquivos do site pode ser visto por quem o visita.

## Como o código está organizado

| Arquivo ou pasta | Para que serve |
| --- | --- |
| `projetos/` | Um arquivo para cada projeto, mais o modelo |
| `src/config.js` | Textos, stack e opções da abertura |
| `src/site.jsx` | Seções do site |
| `src/abertura.jsx` | Animação do terminal |
| `src/ambiente.js` | Ajustes usados pelas duas partes, como a redução de movimento |
| `src/estilos.css` | Cores, fontes e arranjo da tela |
| `src/main.jsx` | Ponto de partida do site |
| `ler-projetos.js` | Lê e confere os arquivos de `projetos/` |
| `vite.config.js` | Montagem do site |
| `vercel.json` | Publicação e regras de segurança |
