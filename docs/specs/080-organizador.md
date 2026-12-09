# SPEC 080 — Organizador (eventos, motoclubes, lojas e empresas)

> **Status:** Implementada
> **Autor:** Assistente IA
> **Data:** 2026-12-09
> **Origem:** organizadores de evento e empresas querem publicar no app sem ter moto e sem ser admin. A aprovação passa pela equipe, pelo Instagram @rolemotobr.
> **Backend:** Cloud Function `api`. Rota nova `adminOrganizadoresRouter` (`/admin/organizadores`) e `POST /perfil/organizador`. Ajustes em `perfilRouter`, `usuariosRouter`, `locaisRouter`, `servicosRouter`, `eventosRouter`, `seriesEventoRouter`, `motoclubesRouter` e `adminMotoclubesRouter`
> **Coleções:** `users` ganha o campo `organizador` e o valor `tipoConta = "organizador"`; `usersnotificacao` ganha o tipo `organizador`
> **Depende de:** SPEC 070 (tipo de conta), SPEC 075 (serviços e balcão), SPEC 076 (localização ao vivo), SPEC 078 (motoclube e líder)

## 1. Decisões

| # | Decisão |
|---|---------|
| Q1 | O Instagram não aceita texto pronto no Direct. O botão copia a mensagem fixa e abre `ig.me/m/rolemotobr`. Não há caminho pelo WhatsApp |
| Q2 | O cadastro de organizador pede nome, foto, empresa/marca (obrigatório) e @ do Instagram (opcional). Não pede moto nem ritmo de pilotagem |
| Q3 | Enquanto pendente, a pessoa usa o app normalmente, sem criar nada. O cartão "Aguardando aprovação" aparece no perfil e no Início |
| Q4/Q19 | O papel fica em `users.organizador`, separado do `tipoConta`, com `status`, `empresa`, `instagram`, `permissoes[]`, `motivo`, `pedidoEm`, `decididoEm`, `decididoPor` e `origemLider` |
| Q5/Q15 | O organizador edita e apaga só o que criou, e só enquanto tem a permissão. Se perder a permissão, o conteúdo continua no ar |
| Q6 | O que ele cria publica direto, sem moderação item a item |
| Q7 | A tela `/admin/organizadores` abre pelo perfil do admin, abaixo de Motoclubes, com o contador de pendentes |
| Q8 | Os admins recebem push e inbox de cada pedido. O organizador recebe na aprovação e na recusa |
| Q9 | O organizador aprovado ganha a tag "Organizador · {empresa}" no perfil |
| Q11/Q13 | Uma conta existente pede pelo perfil (`/perfil/organizador`). Quem foi recusado pode pedir de novo |
| Q12 | O organizador pode cadastrar moto depois e continua organizador |
| Q14/Q18 | Quem vira líder de motoclube passa a ser organizador com `criarEvento` (`origemLider`). Ao deixar a liderança, perde só o que veio dela. Admin não muda |
| Q23 | O serviço criado por um organizador já o torna dono do balcão |
| Q25 | Quinta permissão, `criarMotoclube`: o organizador cadastra o clube em `/motoclubes/novo` (mesmo formulário do admin, sem o campo de líder) e **vira o líder**. O clube entra no ar na hora e os admins recebem um aviso. Vale a regra de um clube por pessoa (409 se já estiver em um) |
| Q26 | O criador edita só brasão, capa, descrição e Instagram; nome, sigla, cidade e líder continuam com o admin. Se o admin tirar a permissão, o clube e a liderança continuam; ela só perde o direito de criar outro |
| Q24 | A 4ª caixa da tela, "rolê com localização ao vivo", liga e desliga a mesma marca `verificadoLocalizacaoAoVivo` da SPEC 076 |

## 2. Permissões

| Permissão | Libera |
|-----------|--------|
| `criarLocal` | `POST /locais`; `DELETE /locais/:id` do que criou |
| `criarServico` | `POST /servicos` (vira dono do balcão); `PUT`/`DELETE /servicos/:id` do que criou |
| `criarEvento` | `POST /eventos` e encontros semanais sem motoclube; gerenciar os que criou |
| `criarMotoclube` | `POST /motoclubes` (vira líder; aparece no menu + como "Motoclube") |
| ao vivo | `verificadoLocalizacaoAoVivo` (SPEC 076) |

Admin continua podendo tudo. O líder de motoclube continua criando eventos do próprio clube.

## 3. Migração

`scripts/migrar-organizadores.mjs` roda em dry-run por padrão e grava só com `--aplicar`. Pode ser rodado de novo sem duplicar nada.

- Nelsinho Amaral: perde o `admin` (no doc e no custom claim). Fica com `criarEvento` e `criarServico`, empresa RidersBnu (@ridersblumenau), e mantém a localização ao vivo.
- Alisson Binski: fica com `criarServico`, empresa e Instagram binskidetail.
- Demais líderes de clube ativo que não são admin recebem `criarEvento`. O Kevin Kistner, que é admin, fica de fora.
