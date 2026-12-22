# SPEC 094 — Padronização do compartilhar

> **Status:** Proposta
> **Autor:** Assistente IA
> **Data:** 2026-12-18
> **Origem:** observação do Bruno durante o refinamento das SPECs 091 a 093: o compartilhar é diferente em rolê, evento, local e feed. O levantamento no código confirmou.
> **Depende de:** SPEC 091 (AP10 flyer inteiro com fundo desfocado, AP13 contagem de compartilhamentos), SPEC 081 (compartilhar do feed no story)
> **Altera:** SPEC 091 AP13 (a contagem de compartilhamentos passa a sair do hook único)
> **QA:** IDs **CP1**–**CP7**, um PR por ID

---

## 1. Decisões do Bruno

| # | Decisão |
|---|---------|
| Q1 | **Uma folha com 3 ações** (Enviar, Copiar link, Imagem para story) em **todo** lugar que compartilha |
| Q2 | **Imagem para story em todo conteúdo com capa**: rolê, evento, local e serviço |
| Q3 | **Serviço ganha o botão de compartilhar**, igual ao dos outros |
| Q4 | **Texto padronizado** no molde título, 📅 quando, 📍 onde, "Abre o convite:" e o link, com **um emoji por tipo**: 🏍️ rolê, 🎪 evento, 📍 local, 🛠️ serviço |
| Q5 | Registrado numa SPEC própria (094) |
| Q6 | **Perfil não entra** na folha. Continua como está |
| Q7 | **Telemetria e desbravado entram** na folha, como CP7 |

## 2. Situação hoje

| Onde | Comportamento | Implementação |
|------|---------------|---------------|
| Card de rolê (Agenda, gerenciar) | Compartilhamento nativo direto | `useCompartilharConvite` |
| Card de evento (Explorar) | Nativo direto | `useCompartilharEvento` (cópia do anterior) |
| **Detalhe do evento** | **Modal com arte de story** | `useCompartilharImagemEvento` (só aqui) |
| Card e detalhe de local | Nativo direto | `useCompartilharLocal` (outra cópia) |
| **Serviço** | **Não tem botão** | — |
| Feed do Início | Folha "Compartilhar" (story, copiar link) | `FolhaCompartilharAtividade` |
| Anúncio do marketplace | Folha própria | `TelaAnuncio.tsx` |
| Motoclube, perfil, telemetria, desbravado | Cada um com a sua função | Quatro implementações |

Os três hooks de convite fazem o mesmo (tentar o compartilhamento nativo, depois WhatsApp, depois copiar o link) e só trocam o texto.

## 3. Recorte

**Entra:** rolê, evento, local, serviço, motoclube, anúncio do marketplace, item do feed do Início.
**Entra também:** telemetria (resumo de um rolê gravado) e desbravado ("Onde já rodei"), no CP7.
**Não entra:** compartilhar **localização ao vivo** do comboio (é outro assunto) e **perfil** (Q6).

## 4. Detalhe por ID

### CP1 — Folha única `FolhaCompartilhar` e hook `useCompartilhar`
1. Componente `FolhaCompartilhar` e hook `useCompartilhar({tipo, id, titulo, linhas, capa})` em `src/components/compartilhar/`.
2. **Três ações:**

| Ação | O que faz |
|------|-----------|
| **Enviar** | Compartilhamento nativo (`compartilharConteudo`), com o texto padrão e o link. Sem suporte nativo, WhatsApp e, por último, copiar |
| **Copiar link** | Copia só o link, com o aviso "Link copiado" |
| **Imagem para story** | Abre a arte do conteúdo para compartilhar ou salvar. Some quando não há capa |

3. **Um aviso único** (toast) para sucesso e erro, com os mesmos textos em todo lugar.
4. Reaproveita `compartilharConteudo` e `compartilharArquivo` de `src/lib/compartilhar.ts` e o modal de imagem existente (`ModalCompartilharImagem`). A folha do feed (SPEC 081) passa a usar o mesmo componente, mantendo a ação "Enviar no meu story".
5. **Contagem** (SPEC 091, AP13): o hook avisa a API quando o envio conclui (`compartilhado` ou `salvo`), uma vez, no lugar certo.
6. Os três hooks duplicados e os botões `BotaoCompartilharRole`, `BotaoCompartilharLocal` e `BotaoCompartilharEvento` são **removidos**, com os testes migrados.

**Arquivos:** `src/lib/compartilhar.ts`, `ModalCompartilharImagem.tsx`, `FolhaCompartilharAtividade.tsx`, `useCompartilharConvite.ts`, `useCompartilharEvento.ts`, `useCompartilharLocal.ts`, `useCompartilharImagemEvento.ts`.

### CP2 — Botão único, no mesmo lugar
- Um só ícone (`share`) e uma só posição: **canto do card** e **cabeçalho do detalhe**.
- Um só componente `BotaoCompartilhar`, que abre a folha do CP1.
- Mesma área de toque e mesmo rótulo de acessibilidade ("Compartilhar {tipo}").
**Arquivos:** `feed.module.css` (`botaoCompartilhar`, `wrapCompartilhar`), `CabecalhoDetalhe.tsx`, `EventoCard.tsx`, `LocalCard.tsx`, `CardDestaqueRole.tsx`.

### CP3 — Texto padrão e emoji por tipo
Molde, para todos os tipos:

```
{emoji} {título}
📅 {quando}
📍 {onde}

Abre o convite:
{link}
```

| Tipo | Emoji do título | Linhas |
|------|-----------------|--------|
| Rolê | 🏍️ | quando, onde |
| Evento | 🎪 | quando (período), onde |
| Local | 📍 | categoria, horário, endereço (sem "quando") |
| Serviço | 🛠️ | categoria, horário, endereço |
| Motoclube | 🏍️ | cidade |
| Anúncio | 🛒 | preço no lugar do "quando" |

- **Evento ou rolê restrito** (exclusivo, de clube): sem data nem lugar, como hoje (`saidaOculta`).
- Um construtor único, `textoCompartilhar(tipo, dados)`, que substitui `textoConvite`, `textoConviteEvento` e `textoConviteLocal`. Os testes atuais de texto são migrados.
- **Observação:** hoje o evento usa 🏍️. Mudar para 🎪 é uma decisão de apresentação do Bruno (Q4).

**Arquivos:** `src/lib/convite.ts`, `convite-evento.ts`, `convite-local.ts`, novo `src/lib/texto-compartilhar.ts`.

### CP4 — Serviço compartilha
- Botão no **card** (`ServicoCard.tsx`) e no **cabeçalho do detalhe**, com a mesma folha.
- Link: a página pública do local já serve ao serviço (`/l/[id]`, mesma coleção `locais`). Se a página pública mostra o rótulo "local", ajustar para "serviço" pela categoria.
**Arquivos:** `ServicoCard.tsx`, `CabecalhoDetalheLocal.tsx`, `src/app/(publico)/l/[id]/`.

### CP5 — Imagem para story em todo conteúdo com capa
- **Rolê, evento, local e serviço** geram a arte (hoje só o evento). O molde visual é o do evento: capa, título, data ou categoria, e o link no adesivo do story.
- **Capa inteira, com fundo desfocado** (SPEC 091, AP10, Q24).
- Sem capa: a ação **Imagem para story** não aparece, e a folha mostra só Enviar e Copiar link.
- Evento ou rolê restrito: a arte **não mostra data nem lugar** (mesma regra do texto).
- Geração no cliente, como hoje (`useCompartilharImagemEvento`), generalizada para `useCompartilharImagem(tipo, dados)`.
**Arquivos:** `useCompartilharImagemEvento.ts`, `ModalCompartilharImagem.tsx`, nova arte por tipo.

### CP6 — Demais telas (motoclube, anúncio, feed)
- **Motoclube** (`TelaClube.tsx:72`), **anúncio** (`TelaAnuncio.tsx:107`) e **item do feed** passam a usar a folha do CP1, cada um com o seu texto do CP3.
- O anúncio mantém a imagem do produto como "Imagem para story".

### CP7 — Telemetria e desbravado na mesma folha
**Hoje:** os dois geram uma imagem (pôster 1080×1920) e abrem um modal próprio com prévia, "Compartilhar" e "Salvar no celular" (`useCompartilharDesbravado`, `BotaoCompartilharTelemetria`). Não têm capa nem página de convite: o rodapé da imagem traz o link geral de boas-vindas (`linkAfiliado("bemvindo")`).

**Regra:**
1. Os dois passam a abrir a **mesma `FolhaCompartilhar`** do CP1, com a prévia da imagem no lugar da capa.
2. **Ações** nesses dois casos:

| Ação | O que faz |
|------|-----------|
| **Enviar** | Compartilhamento nativo com a imagem e o texto padrão (abaixo) |
| **Salvar no celular** | Salva a imagem na galeria. Substitui "Imagem para story" aqui, porque a imagem já é o conteúdo |
| **Copiar link** | Copia o link geral de boas-vindas. Sem página própria por rolê ou por pessoa |

3. **Texto padrão** no molde do CP3, com título e uma linha de resumo:
   - Telemetria: `🏍️ {nome do rolê}`, `📏 {km} · ⏱️ {tempo}`, "Rolê gravado no Rolê Moto", link.
   - Desbravado: `🗺️ Onde já rodei`, `📍 {n} cidades · {km} km · {n} estados`, "Conheça o Rolê Moto", link.
4. A geração do pôster continua no cliente, e só quando a folha abre (hoje já é assim, para não gerar o canvas antes de precisar).
5. Os modais `MODAL_COMPARTILHAR_DESBRAVADO` e o botão `BotaoCompartilharTelemetria` são trocados pela folha, e os textos de toast ("Imagem salva na galeria", "Atualize o app…") passam para o aviso único do CP1.
6. A contagem de compartilhamento (SPEC 091, AP13) **não** se aplica a esses dois, porque não há evento.

**Arquivos:** `useCompartilharDesbravado.ts`, `PlacarDesbravado.tsx`, `BotaoCompartilharTelemetria.tsx`, `CabecalhoTelemetria.tsx`, `gerar-imagem-share.ts`, `src/lib/afiliado.ts`.

## 5. Ordem de entrega sugerida
1. **CP1 e CP3:** folha, hook e texto, sem mudar nenhum botão ainda
2. **CP2:** troca os botões de rolê, evento e local pela folha
3. **CP4:** serviço (entra junto com o CP2, porque usa o mesmo componente)
4. **CP5:** arte de story por tipo
5. **CP6:** motoclube, anúncio e feed
6. **CP7:** telemetria e desbravado (depois do CP5, porque reaproveita a prévia por imagem)

**Cruza com:** SPEC 091 AP13 (contagem de compartilhamentos), AP10 (flyer inteiro), e AB5 da SPEC 093 (o "Atalhos" não compartilha nada, sem conflito).

## 6. Perguntas em aberto

Nenhuma. O emoji 🎪 do evento vale só para mensagens novas; as que já circulam não mudam e a página do convite não muda.
