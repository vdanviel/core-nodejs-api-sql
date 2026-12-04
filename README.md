# Documentação do Core Node.js API SQL

O Core Node.js API SQL é uma base para desenvolvimento de APIs RESTful em Node.js, organizada em módulos no padrão Model/Controller/Router. A persistência é feita com Sequelize; a configuração fornecida usa MySQL (`mysql2`). O projeto também inclui autenticação JWT, autorização por escopos e envio de e-mails.

### Estrutura do Projeto:

```plaintext
├── corenode.js                         // CLI para gerar e listar módulos/helpers.
├── index.js                            // Inicializa banco, configura Express e inicia o servidor.
└── src
    ├── command/generator               // Geradores de módulos e helpers.
    ├── command/template/module          // Templates Sequelize para módulos vazios/completos.
    ├── connection/database.js           // Instância Sequelize e conexão/sincronização.
    ├── controller                       // Lógica de aplicação e acesso aos models.
    ├── helper                           // Helpers auxiliares.
    ├── mail                             // Envio de e-mails e templates HTML.
    ├── middleware                       // Autenticação, escopos e tratamento de erros.
    ├── model                            // Models Sequelize, incluindo access/.
    ├── router                           // Rotas HTTP, incluindo version/ e access/.
    └── util                             // Utilitários compartilhados.
```

### Fluxo de Requisição
1. A requisição chega ao Express em `index.js`.
2. O prefixo `/v1` encaminha a chamada para `src/router/version/version1Router.js`.
3. O router da versão escolhe o router do recurso.
4. O router chama o controller, que consulta ou altera os dados por meio do model Sequelize.
5. O resultado retorna ao cliente como resposta HTTP.

`index.js` -> `/v1` -> `version1Router` -> router do recurso -> controller -> model Sequelize -> banco relacional

### Model

```javascript
import { DataTypes } from 'sequelize';
import { sequelize } from '../connection/database.js';

const Foo = sequelize.define('Foo', {
    id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING, allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    value: { type: DataTypes.FLOAT, allowNull: true },
    status: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW }
}, {
    tableName: 'foo',
    timestamps: false
});

export { Foo };
```

Um model representa uma tabela relacional. `sequelize.define()` recebe o nome do model, os atributos e opções como `tableName`. Os tipos vêm de `DataTypes`; opções como `allowNull`, `defaultValue`, `primaryKey` e `autoIncrement` descrevem as colunas. Como neste exemplo `timestamps` está desativado, os campos `created_at` e `updated_at` são declarados explicitamente. Consulte o model real antes de assumir nomes de colunas ou convenções.

Os models do projeto são definidos diretamente com `sequelize.define()` e exportados para controllers. Operações comuns incluem `Foo.create(dados)`, `Foo.findByPk(id)`, `Foo.findAll()`, `Foo.findOne({ where: { ... } })` e `Foo.update(dados, { where: { ... } })`.

### Controller

O controller centraliza a lógica de manipulação dos dados relacionados à entidade , utilizando os métodos do model para interagir com o banco de dados. Ele é responsável por orquestrar ações como criação, atualização, busca e exclusão de registros da tabela`.

Exemplo de consulta e criação usando Sequelize:
```javascript
import { Foo } from '../model/Foo.js';

class FooController {
    async find(id) {
        return Foo.findByPk(id);
    }

    async create(name, description) {
        return Foo.create({ name, description });
    }
}

const fooController = new FooController();
export { fooController };
```

`findByPk()` consulta pela chave primária; em consultas por outros campos, use `where`, por exemplo `Foo.findOne({ where: { name } })`. Para inserção use `create()`; métodos como `insertOne()` e identificadores `ObjectId` pertencem ao driver MongoDB e não se aplicam aqui.

## Router

O router é responsável por mapear as rotas da API relacionadas à entidade, conectando os endpoints HTTP com os métodos do controller. Ele também aplica autenticação, autorização e validações em cada requisição.

Exemplo:
```javascript
import express from 'express';
import { fooController } from '../controller/FooController.js';

const fooRouter = express.Router();

fooRouter.get('/:id', async (req, res) => {
    const foo = await fooController.find(req.params.id);
  if (!foo) return res.status(404).send({ error: 'Não encontrado.' });
  return res.send(foo);
});

fooRouter.post('/', async (req, res) => {
    const foo = await fooController.create(req.body.name);
  return res.status(201).send(foo);
});

export { fooRouter };
```

O servidor usa Express 5 e registra um middleware central de erros. Exceções lançadas por handlers `async` são encaminhadas ao `errorHandler`; erros com `status`/`statusCode` usam esse código HTTP, e os demais retornam 500.
## Corenode, a solução CLI para automatizar tarefas

O `corenode` é um CLI feito com `commander.js` utilizado para criar elementos dentro do ecosistema do projeto.

O comando base para uso é:

```plaintext
npm run corenode
```

### Módulos (module)

Um módulo reúne os elementos principais do padrão MVC: **Model**, **Controller** e **Router**.  
Com os comandos `module <ação>`, é possível gerenciar automaticamente toda a estrutura de um módulo, acelerando o desenvolvimento e eliminando etapas repetitivas.

Os arquivos são gerados em `src/model/`, `src/controller/` e `src/router/`. O router gerado não é registrado automaticamente: importe-o e monte-o em `src/router/version/version1Router.js` para disponibilizar seus endpoints.

---

#### Comandos Disponíveis

| Comando                                  | Descrição                        | Exemplo                                                  |
|------------------------------------------|----------------------------------|----------------------------------------------------------|
| `module generate <name>`                  | Gera um módulo com templates vazios (padrão) | `npm run corenode module generate order`                 |
| `module generate <name> <mode>`           | Gera um módulo com exemplos CRUD quando `mode` é `complete` | `npm run corenode module generate order complete` |
| `module remove <name>`                    | Remove os arquivos do módulo                | `npm run corenode module remove order`                   |
| `module list`                             | Lista os models encontrados                 | `npm run corenode module list`                           |

---

### Ajudadores (helper)

Um **helper** é uma camada auxiliar do controller, utilizada quando é necessário adicionar métodos além das operações básicas de CRUD.
Por exemplo, se um método dentro do controller começar a ficar muito extenso ou complexo, você pode extrair parte dessa lógica para um helper dedicado. O helper deve seguir o mesmo nome do controller correspondente — se o controller se chamar `fooController.js`, então o helper deve ser `fooHelper.js`.
Essa abordagem mantém o código mais organizado, modular e fácil de manter. Além disso, existem ferramentas e comandos que podem automatizar a criação desses helpers conforme o padrão definido.


|Comando                                  | Descrição                        | Exemplo                                                  |
|-----------------------------------------|----------------------------------|----------------------------------------------------------|
| `helper create user`                    | Cria um novo helper              | `npm run corenode helper create user`                    |
| `helper remove user`                    | Remove um helper do sistema      | `npm run corenode helper remove user`                    |
| `helper list`                           | Lista todos os helpers presentes | `npm run corenode helper list`                           |





## Versionamento da API

As rotas da versão atual são agrupadas em `src/router/version/version1Router.js` e montadas pelo `index.js` no prefixo `/v1`. No estado atual do projeto, esse router registra `customer` e `token`:

```javascript
import express from 'express';
import { customerRouter } from '../customerRouter.js';
import { personalAccessTokenRouter } from '../access/PersonalAccessTokenRouter.js';

const version1Router = express.Router();
version1Router.use('/customer', customerRouter);
version1Router.use('/token', personalAccessTokenRouter);

export {version1Router};
```

Por exemplo, `GET /v1/customer/me` é uma rota de cliente. Um módulo criado pelo CLI só passa a fazer parte da API depois de ser importado e registrado nesse router. O servidor escuta a porta `3330` definida em `index.js`.

O `index.js` carrega as variáveis com `dotenv`, configura JSON, sessão e CORS, conecta e sincroniza os models com o banco, inicializa o papel padrão e só então inicia o servidor. O middleware global `errorHandler` formata erros não tratados.

```javascript
app.use('/v1', cors(corsOptions), version1Router);
app.use(errorHandler);

async function start() {
    await connectDatabase();
    await initializeDefaultRole();
    app.listen(3330);
}

await start();
```

###  Middlewares:

**Verifica a autenticação:**
O middleware `isAuth` valida o token Bearer. Sem token, responde 401 com `jwt_missing`; com token inválido ou expirado, responde 403 com `jwt_invalid`. Quando válido, guarda as claims decodificadas em `req.auth`. No login atual, a claim `data` contém o registro de autenticação e o identificador do cliente fica em `req.auth.data.sub`.

Lembre-se, os responses que esse middleware pode gerar em casos de erros são:
- `{ jwt_missing: 'No token provided.' }`, caso o JWT não tenha sido passado no header Bearer Token.
- `{ jwt_invalid: 'Invalid or expired token.' }`, caso o JWT tenha sido passado, porém é inválido ou expirado.

Exemplo:
```javascript
customerRouter.get('/me', isAuth, checkScope('read:customer'), async (req, res) => {
    const customer = await CustomerController.find(req.auth.data.sub);
    return res.send(customer);
});
```

**Checa o nível de permissão (Proteção por Escopo ou Função):**
O middleware `checkScope(requiredScope)` verifica se o JWT contém o escopo solicitado. Token inválido/ausente resulta em 401 (`jwt_invalid`); token válido sem permissão resulta em 403 (`scope_error`).

`checkScope('read:customer')` valida se o JWT contém o escopo exigido. No login atual, os escopos são lidos do campo `permissions` do papel `customer-role`, consultado no model `Role`, e copiados para a claim `scope` do JWT. Ao iniciar, o sistema cria esse papel se ainda não existir, com as permissões padrão `read:customer`, `write:customer`, `update:customer` e `delete:customer`.

O trecho relevante do login é:

```javascript
const role = await roleController.find('customer-role');
const encodedJwt = jwt.sign({
    data: currentAuth,
    scope: Array.isArray(role?.permissions) ? role.permissions : []
}, process.env.JWT_SECRET, { expiresIn: '168h' });
```

Os escopos seguem a convenção `ação:recurso`:
- `read`, `write`, `delete`, `update`, etc. **são ações**.
-  `foo`, `user`, `post`, etc. são **recursos/entidades**.

Você pode expandir isso como quiser. Exemplos:
- `read:adminPanel`
- `delete:user`
- `update:settings`
- `read:logs`

Para proteger uma rota, passe uma única string de escopo ao middleware `checkScope()` junto com `isAuth`:

Exemplo:
```javascript
//src/router/fooRouter.js

fooRouter.get('/find/:id', isAuth, checkScope('read:foo'), async (req, res) => {
    const foo = await fooController.find(req.params.id);
    return res.send(foo);
});
```

O `checkScope` espera uma string, como `'read:foo'`, e verifica a lista `scope` do JWT. Não passe um array como argumento.

### Configuração Inicial:
Instale as dependências:
`npm install`

**Configure o arquivo `.env` na raiz do diretório:**
Use `.env.sample` como referência. Para a conexão padrão MySQL, configure `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` e `DB_PASSWORD`; `DB_DIALECT` usa `mysql` por padrão. O database informado em `DB_NAME` precisa existir no servidor e o usuário precisa ter permissão para criar tabelas. Configure também `JWT_SECRET` e `SESSION_SECRET_PASS`; defina `SPA_APPLICATION_URL` para a origem permitida pelo CORS. As variáveis `MAIL_*` são necessárias para os fluxos que enviam e-mail.

**Inicie o servidor com:**
`npm run dev`

Na inicialização, `sequelize.authenticate()` valida a conexão e `sequelize.sync()` cria as tabelas ausentes conforme os models carregados. Isso não cria o database no servidor nem substitui um fluxo de migrations para alterações controladas de schema. O servidor inicia na porta `3330`.

O script `npm test` ainda é apenas um placeholder (`echo 'testing'`); ele não executa uma suíte de testes.


## Convenções do projeto:
- MVC (Representado como Model/Controller/Router)
- JWT
- Autenticação / Autorização por escopo
- Integrações
- SOLID
- camelCase