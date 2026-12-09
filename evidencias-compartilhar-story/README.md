# SPEC 081 — Compartilhar no story pela timeline

Gerado no emulador isolado (projeto `demo-rolemoto`), iPhone 15, tema escuro.
Reproduzir: `scripts/seed-compartilhar-story-local.mjs <pasta-imagens>` e depois
`scripts/evidencias-compartilhar-story.mjs` (Next em :3004 apontando para o emulador).

| Arquivo | O que mostra |
|---|---|
| 01 | Folha do aviãozinho: só "Compartilhar no meu story" e "Copiar link" (rolê) |
| 02 | Prévia do card ao vivo do rolê + Publicar |
| 03 | Toast "Adicionado ao seu story" |
| 04 | Mesma folha depois de publicar: "Já está no seu story · Ver story" |
| 05 | Player: card do rolê com botão "Ver rolê" |
| 06 | Toque em "Ver rolê" cai em `/roles/[id]` |
| 07, 08 | Folha e prévia do traçado (telemetria) |
| 09 | Prévia da foto |
| 10 | Prévia de rolê fechado visto por quem não foi aceito: saída oculta |
| 11 | Player do Caio passando pelos 5 stories (rolê, traçado, foto, rolê fechado, evento) |
| 12 | Caixa de notificações da Ana: "… compartilhou seu {rolê/evento/foto/traçado} no story" |
| 13 | Tocar no aviso abre o story de quem compartilhou |
| 14 | Ana apaga o rolê fechado: a story dele é pulada (5 → 4 barras) |
| api-checagens.md | 36 checagens da API (201/200/404/400/429, sigilo, avisos, cancelado some) |
