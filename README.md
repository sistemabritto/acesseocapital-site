# acesseocapital.com.br

Site da Acesse o Capital (Jéssica Souza). Astro estático + uma função (`/api/lead`) na Vercel.

- `/simule`: formulário passo a passo → cria o lead no CRM (`crm.acesseocapital.com.br`, formulário público `simule`, funil "Simulação de crédito") → agenda do Cal.com (`jessica-souza-pqfrny/simulacao`).
- `/agenda`: link curto para a agenda (usado no template `black_porto_agendar`).
- Design system: `design-system/MASTER.md` e `src/styles/tokens.css`.

## Deploy
GitHub Actions (`.github/workflows/deploy.yml`): PR gera preview, `main` publica em produção. Segredos do repositório: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`.

## Local
`npm ci && npm run dev` · testes: `npm test`
