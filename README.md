# Folio

Site pessoal com meus projetos de ETL, feito em React com visual de terminal.

Cada projeto é um arquivo na pasta [`projetos`](projetos).

## Adicionar um projeto

1. Abra [`projetos/_modelo.yml`](projetos/_modelo.yml) e copie o conteúdo.
2. Na pasta `projetos`, clique em **Add file** e depois em **Create new file**.
3. Dê um nome terminado em `.yml`, como `meu-projeto.yml`, cole o modelo e preencha.
4. Clique em **Commit changes**.

## Remover um projeto

Abra o arquivo dele na pasta `projetos`, clique nos três pontos e em **Delete file**.

## Adicionar um vídeo

Envie o vídeo ao YouTube (pode ser como "não listado") e coloque o endereço no arquivo do projeto:

```yaml
videos:
  - titulo: Decisões de arquitetura
    endereco: https://youtu.be/CODIGO_DO_VIDEO
```

Vídeos marcados como "privado" no YouTube não funcionam no site.

## Se algo estiver errado

A publicação para, o site no ar não muda e a mensagem diz qual arquivo e qual campo corrigir.

## Outros textos

Nome, contato, stack e a tela de abertura ficam em [`src/config.js`](src/config.js). Para desligar a abertura, use `ativa: false`.

## Rodar no computador

Precisa do Node.js 22.

```
npm install
npm run dev
```
