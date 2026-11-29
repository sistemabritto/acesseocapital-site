# Design system — Acesse o Capital

Fonte da verdade visual do site. Tokens em `src/styles/tokens.css`. Uma página só pode mudar regra aqui com um arquivo em `design-system/pages/<pagina>.md`.

## Marca
- Logo: triângulo "A" dourado com `@acesseocapital`, sobre azul-marinho (arquivo original no Drive/Transfers; recortes em `public/`).
- Personalidade: consultoria de crédito e consórcio séria, próxima e direta. Premium sem ostentação.
- Profissional: Jéssica Souza, consórcio e crédito Porto Bank (título do Instagram @jessica_daporto). Não citar números, prêmios ou parcerias que ela não confirmar.

## Cor
| Papel | Token | Hex |
|---|---|---|
| Fundo | `--color-bg` | #01122C |
| Fundo elevado | `--color-bg-raised` | #0A1F42 |
| Superfície (cartão, opção) | `--color-surface` | #0F2A55 |
| Borda | `--color-border` / `--color-border-strong` | #22406F / #3A5A8C |
| Texto | `--color-text` | #F4EEE2 |
| Texto secundário | `--color-text-muted` | #B9C3D6 |
| Destaque / botão | `--color-gold` | #E3B25C |
| Dourado profundo (detalhe) | `--color-gold-strong` | #C07830 |
| Texto no botão | `--color-on-gold` | #0A1730 |
| Erro / sucesso | `--color-error` / `--color-success` | #FF9A8A / #7FD8A6 |

Contraste: texto 16,9:1; secundário 9,8:1; botão 9,0:1 (meta LP Wizard ≥ 7:1 no CTA).

## Tipografia
- Títulos: serifada do sistema (Iowan Old Style, Palatino, Georgia). Remete ao "capital" tradicional sem baixar fonte.
- Texto: `system-ui`. Corpo 18px, linha 1,55. Nenhuma fonte externa (regra do LP Wizard).

## Componentes
- **Botão principal**: dourado, texto marinho, 52px de altura, largura total no celular, 1 por tela.
- **Opção (radio em cartão)**: cartão de superfície, borda 1px, selecionado = borda dourada + fundo dourado 14%; tocar avança.
- **Campo**: rótulo visível acima, ajuda abaixo, erro logo abaixo do campo em `--color-error`, foco com anel `--color-focus`.
- **Progresso**: "Pergunta X de N" + barra dourada.

## Regras de conversão (LP Wizard)
1 CTA por tela · CTA visível sem rolar em 375px · microcopy de confiança abaixo do botão · alvos ≥ 44px · corpo ≥ 18px · `prefers-reduced-motion` respeitado · imagens com largura e altura · links de /privacidade no rodapé · sem escassez inventada (o prazo de 30/11 vem da própria campanha).
