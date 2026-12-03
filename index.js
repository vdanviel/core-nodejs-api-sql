import express from "express";
import session from 'express-session';
import { version1Router } from "./src/router/version/version1Router.js";
import cors from 'cors';
import { errorHandler } from "./src/middleware/errorHandler.js";
import { httpDebugHandler } from "./src/middleware/httpDebugHandler.js";
import swaggerUi from "swagger-ui-express";
import { connectDatabase } from './src/connection/database.js';
import { initializeDefaultRole } from './src/model/access/role.js';
import { initFixedWorkers } from './src/jobs/worker.js';
import { generateSwagger } from "./swagger.js";
import Env from "./src/util/Env.js";

const app = express();
const port = Env.getApiPort();

// passa a aplicação para application/json
app.use(express.json());

//configura o session
app.use(session({
  secret: Env.getSessionSecretPass(),
  resave: false,
  saveUninitialized: true,
  cookie: {
    secure: false // Deixa `false` para desenvolvimento (sem HTTPS). Em produção, coloque `true` se usar HTTPS.
  }
}));

//configura o cors
var corsOptions = {
  origin: Env.getSpaApplicationUrl(),
  optionsSuccessStatus: 200,
  credentials: true
}

app.use(httpDebugHandler);

//recupera todas as rotas da versão da API...
app.use("/v1", cors(corsOptions), version1Router);

//main
app.get('/', (req, res) => {

  return res.send("API CORENODEJS API");

});

//middleware que lida com os erros nas rotas
app.use(errorHandler);

async function start() {
  try {
    const swaggerDocument = await generateSwagger();
    app.use("/docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));
    await connectDatabase();
    await initializeDefaultRole();
    initFixedWorkers();
    app.listen(port, () => {
      console.log(`API is running on ${port} port!`);
    });
  } catch (error) {
    console.error('API startup failed:', error);
    process.exitCode = 1;
  }
}

await start();