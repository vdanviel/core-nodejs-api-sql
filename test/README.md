# Testes da API

Suíte de testes da API, dividida em três categorias com runners diferentes:

| Categoria | Runner | Extensão | O que cobre |
|---|---|---|---|
| `unit` | Vitest | `*.test.js` | Funções puras e configurações, sem HTTP |
| `feature` | Vitest + Supertest | `*.test.js` | Rotas reais da API com dependências externas simuladas |
| `e2e` | Playwright | `*.spec.js` | Opcional; exige uma SPA externa, não incluída neste projeto |

---

## 1. Estrutura e propósito de cada pasta

```
test/
├── run.sh        # Orquestrador CLI (entry point recomendado)
├── setup/        # Configuração do ambiente de testes
├── helper/       # Auxiliares para os testes e2e opcionais
├── unit/         # Testes de lógica isolada
├── feature/      # Testes de rota/endpoint da API
└── e2e/          # Testes de fluxo completo no navegador
    └── .output/  # Artefatos gerados pelo Playwright (descritos abaixo)
```

- **`unit/`** — testa código **isolado**: funções, utilitários e configurações, importando direto de `src/` sem subir servidor, sem HTTP e sem depender de estado da aplicação. É a categoria mais rápida e estável; quando algo é uma regra de negócio pura (validação de CPF, geração de código, formatação...), o lugar é aqui.

- **`feature/`** — testa rotas reais com Supertest, validando status, corpo e integração com a fila. Banco e Redis são simulados para a suíte poder rodar sem serviços externos.

- **`e2e/`** — os testes existentes dependem de uma SPA que não faz parte deste repositório. Eles não são incluídos em `./test/run.sh all`; execute essa categoria somente quando a SPA e os serviços necessários estiverem disponíveis.

- **`setup/`** — `loadTestEnv.js` configura o ambiente de teste antes da importação dos módulos.

- **`helper/`** — contém utilitários compartilhados pelos testes e2e.

- **`e2e/.output/`** — **gerado pelo Playwright**, não é código:
  - `report/` — relatório HTML da última execução (`npx playwright show-report test/e2e/.output/report`)
  - `result/` — screenshots/traces das falhas (o trace é gravado no retry)

  Ambos já estão no `.gitignore` e podem ser apagados a qualquer momento.

> Os arquivos de teste listados na seção 5 mudam conforme a suíte evolui; o que importa é o propósito de cada pasta acima.

Arquivos de configuração relacionados ficam na raiz do repositório:

- `vitest.config.js` — define `TEST_MODE=1` e **exclui** `test/e2e/**` do Vitest.
- `playwright.config.js` — define `TEST_MODE=1`, sobe backend/frontend e aponta relatórios para `test/e2e/.output/`.

---

## 2. Pré-requisitos

Unit e feature não precisam de serviços externos. Instale as dependências na raiz:

   ```bash
   npm install
   ```

E2E é opcional e exige uma SPA em `../frontend`, além de serviços e do navegador do Playwright:

```bash
npx playwright install chromium
```

---

## 3. Como rodar

### Via `run.sh` (recomendado)

```bash
# a partir da raiz do repositório
./test/run.sh unit                       # todos os unit
./test/run.sh feature                    # todos os feature
./test/run.sh e2e                        # todos os e2e
./test/run.sh all                        # unit → feature, em sequência

# um arquivo (o sufixo .test.js é completado automaticamente)
./test/run.sh feature user.feature
./test/run.sh e2e login.spec.js

# um teste específico — texto LITERAL (describe + it juntos, separados por espaço)
./test/run.sh feature user.feature -t 'registers a customer'
./test/run.sh unit Util -t 'aceita um CPF válido'

# filtro por regex
./test/run.sh unit Util -r 'isValidDocument.*CPF v[aá]lido'

# listar os nomes dos testes (para descobrir o texto do filtro)
./test/run.sh feature user.feature -v
```

Flags: `-t/--test <texto>` (literal), `-r/--regex <regex>`, `-v/--verbose`, `-h/--help`.

> Um 3º argumento posicional sem flag é tratado como regex (compatibilidade com o formato antigo).

### Via npm

```bash
npm test            # executa unit e feature via test/run.sh
```

O `run.sh` força execução em série. E2E pode ser selecionado explicitamente com `./test/run.sh e2e`.

### Relatório do e2e

```bash
npx playwright show-report test/e2e/.output/report
```

## 4. Suporte (`setup/` e `helper/`)

### `setup/loadTestEnv.js`

Carrega `.env` e `.env.test` antes dos testes. Unit e feature não precisam de `.env.test`; os valores de ambiente são usados quando disponíveis.

### `helper/http.js`

Contém auxiliares de usuário/JWT utilizados pelos testes e2e opcionais.

---

## 5. Guia para escrever novos testes

### Convenções

- Nome do arquivo: `nome.test.js` em `unit/` ou `feature/`; `nome.spec.js` em `e2e/`.
- Nome completo de um teste = `describe` + ` ` + `it` → é o que `-t`/`-r` usam para filtrar.
- Importe os módulos de `../../src/...` (relativo ao arquivo de teste) e monte um Express pequeno para testar rotas.

### Unit

Para funções/utilitários puros — sem app, sem HTTP:

```js
import { describe, it, expect } from 'vitest';
import Utils from '../../src/util/Util.js';

describe('Utils.meuMetodo', () => {
  it('retorna o esperado', () => {
    expect(Utils.meuMetodo('entrada')).toBe('saida');
  });
});
```

Para checar configuração (como `testDatabase.test.js`), basta importar o módulo de conexão e inspecionar `sequelize.config`.

### Feature (Supertest)

```js
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import express from 'express';
import { customerRouter } from '../../src/router/customerRouter.js';

const app = express();
app.use(express.json());
app.use('/v1/customer', customerRouter);

describe('/v1/customer/rota', () => {
  it('descrição do comportamento', async () => {
    const response = await request(app)
      .post('/v1/customer/rota')
      .send({ campo: 'valor' });

    expect(response.status).toBe(200);
  });
});
```

Boas práticas:

- Simule persistência e serviços externos com mocks para manter a suíte independente.
- Não dependa de ordem entre arquivos: cada um roda de forma independente.

### E2E (Playwright)

```js
import { test, expect } from '@playwright/test';
import { testUser } from '../helper/http.js';

test.describe('Fluxo X', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/rota');
  });

  it('descrição do fluxo', async ({ page }) => {
    const user = await testUser();

    await page.getByLabel('E-mail').fill(user.email);
    await page.getByLabel('Senha').fill("password");

    const [response] = await Promise.all([
      page.waitForResponse((res) => res.url().includes('/endpoint') && res.request().method() === 'POST'),
      page.getByRole('button', { name: 'Entrar' }).click(),
    ]);

    expect(response.status()).toBe(200);
    await expect(page).not.toHaveURL(/\/rota/);
  });
});
```

Dicas:

- Espere a resposta da API junto com o clique (`Promise.all`) em vez de `waitForTimeout`.
- Selecione por role/label acessível (`getByRole`, `getByLabel`) — mais estáveis que seletores CSS.
- Erros e prints do Next/back-end aparecem no console com prefixo `[WebServer]`.
- Rode um arquivo só enquanto desenvolve: `./test/run.sh e2e login.spec.js -v`.
