require("dotenv").config();

const path = require("path");
const crypto = require("crypto");
const express = require("express");
const { MongoClient } = require("mongodb");

const MONGODB_URI = process.env.MONGODB_URI;
const DB_NAME = process.env.DB_NAME || "H_rh";
const COLLECTION_NAME = process.env.COLLECTION_NAME || "gente_RH";
const PORT = Number.parseInt(process.env.PORT || "3000", 10);
const HOST = process.env.HOST || "0.0.0.0";
const SENHA_ADMIN = String(process.env.ADMIN_PASSWORD || "").trim();
const PUBLIC_ORIGINS = String(process.env.PUBLIC_ORIGINS || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const SERVE_PUBLIC = String(process.env.SERVE_PUBLIC || "true").toLowerCase() !== "false";
const SESSION_HOURS = Number.parseInt(process.env.ADMIN_SESSION_HOURS || "8", 10);

if (!MONGODB_URI) {
  console.error("Faltou MONGODB_URI no arquivo .env");
  process.exit(1);
}
if (!SENHA_ADMIN) {
  console.error("Faltou ADMIN_PASSWORD no arquivo .env");
  process.exit(1);
}
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  console.error("PORT invalido");
  process.exit(1);
}

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(express.json({ limit: "1mb" }));

app.use((req, res, next) => {
  const origin = req.get("origin");
  const origemLiberada =
    PUBLIC_ORIGINS.includes("*") ||
    (origin && PUBLIC_ORIGINS.includes(origin));

  if (origin && origemLiberada) {
    res.set("Access-Control-Allow-Origin", origin);
    res.set("Vary", "Origin");
  }
  res.set("Access-Control-Allow-Headers", "Content-Type, Authorization, x-admin-password");
  res.set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");

  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

if (SERVE_PUBLIC) {
  app.use(express.static(path.join(__dirname, "public"), {
    maxAge: process.env.NODE_ENV === "production" ? "1h" : 0,
    setHeaders(res, filePath) {
      if (/(\.(html|js|json))$/i.test(filePath)) {
        res.set("Cache-Control", "no-cache");
      }
    }
  }));
}

const normMat = (s) =>
  String(s || "").replace(/\D/g, "").replace(/^0+/, "");
const RE_DATA = /^\d{2}\/\d{2}\/\d{4}$/;

function validarData(valor) {
  if (!RE_DATA.test(valor)) return null;
  const [dia, mes, ano] = valor.split("/").map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  if (
    data.getUTCFullYear() !== ano ||
    data.getUTCMonth() !== mes - 1 ||
    data.getUTCDate() !== dia
  ) {
    return null;
  }
  const pad = (numero) => String(numero).padStart(2, "0");
  return `${pad(dia)}/${pad(mes)}/${ano}`;
}

function senhaConfere(informada) {
  const a = crypto
    .createHash("sha256")
    .update(String(informada || "").trim())
    .digest();
  const b = crypto
    .createHash("sha256")
    .update(SENHA_ADMIN)
    .digest();
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const sessaoAdmin = new Map();

function criarSessaoAdmin() {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = Date.now() + (SESSION_HOURS > 0 ? SESSION_HOURS : 8) * 60 * 60 * 1000;
  sessaoAdmin.set(token, expiresAt);
  return { token, expiresAt };
}

function tokenDoAdmin(req) {
  const authorization = req.get("authorization") || "";
  if (authorization.startsWith("Bearer ")) {
    return authorization.slice(7).trim();
  }
  return "";
}

function exigeAdmin(req, res, next) {
  const token = tokenDoAdmin(req);
  const expiresAt = token ? sessaoAdmin.get(token) : undefined;

  if (expiresAt) {
    if (expiresAt > Date.now()) return next();
    sessaoAdmin.delete(token);
  }

  // Compatibilidade temporaria para versoes anteriores do painel.
  if (senhaConfere(req.get("x-admin-password"))) return next();

  return res.status(401).json({ erro: "Nao autorizado" });
}

const tentativas = new Map();

function tentaLogin(req, res, next) {
  const ip = req.ip || "desconhecido";
  const agora = Date.now();
  const lista = (tentativas.get(ip) || [])
    .filter((timestamp) => agora - timestamp < 15 * 60 * 1000);

  if (lista.length >= 10) {
    return res.status(429).json({
      erro: "Muitas tentativas. Aguarde alguns minutos."
    });
  }
  next();
}

function registraTentativaIncorreta(req) {
  const ip = req.ip || "desconhecido";
  const agora = Date.now();
  const lista = (tentativas.get(ip) || [])
    .filter((timestamp) => agora - timestamp < 15 * 60 * 1000);
  lista.push(agora);
  tentativas.set(ip, lista);
}

function validarRegistro(registro) {
  if (!registro || typeof registro !== "object") return null;

  // Campos oficiais (iguais aos do banco): inicio_Ferias, Fim_Ferias, operacao.
  // Ainda aceita os nomes antigos (dataOriginal, novaData, status) na entrada.
  const matricula = String(registro.matricula || "").trim();
  const nome = String(registro.nome || "").trim();
  const inicio = String(registro.inicio_Ferias || registro.dataOriginal || "").trim();
  const fim = String(registro.Fim_Ferias || registro.novaData || "").trim();
  const operacao = String(registro.operacao || registro.status || "").trim();

  if (!/^\d+$/.test(matricula) || matricula.length > 20) return null;
  if (!nome || nome.length > 200) return null;
  const inicioNormalizado = validarData(inicio);
  const fimNormalizado = validarData(fim);
  if (!inicioNormalizado || !fimNormalizado) return null;
  if (!operacao || operacao.length > 60) return null;

  return {
    matricula,
    matriculaNorm: normMat(matricula),
    nome,
    inicio_Ferias: inicioNormalizado,
    Fim_Ferias: fimNormalizado,
    operacao
  };
}

// Converte qualquer data guardada no banco (texto dd/mm/aaaa, ISO ou Date) para dd/mm/aaaa
function dataBR(valor) {
  if (valor === undefined || valor === null || valor === "") return "";
  const pad = (n) => String(n).padStart(2, "0");
  if (valor instanceof Date) {
    if (Number.isNaN(valor.getTime())) return "";
    return `${pad(valor.getUTCDate())}/${pad(valor.getUTCMonth() + 1)}/${valor.getUTCFullYear()}`;
  }
  const texto = String(valor).trim();
  const br = texto.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (br) return `${pad(br[1])}/${pad(br[2])}/${br[3]}`;
  const iso = texto.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  return texto;
}

// O que a API devolve. Lê os campos oficiais e, se faltarem, os nomes antigos (registros salvos
// pela versão anterior do painel). Tudo sai como texto, nunca undefined.
function publico(doc) {
  return {
    matricula: String(doc.matricula ?? ""),
    nome: String(doc.nome ?? ""),
    inicio_Ferias: dataBR(doc.inicio_Ferias ?? doc.dataOriginal),
    Fim_Ferias: dataBR(doc.Fim_Ferias ?? doc.novaData),
    operacao: String(doc.operacao ?? doc.status ?? "")
  };
}

async function main() {
  const client = new MongoClient(MONGODB_URI, {
    serverSelectionTimeoutMS: 10000
  });
  await client.connect();

  const col = client.db(DB_NAME).collection(COLLECTION_NAME);

  const pendentes = await col.find({
    $or: [
      { matriculaNorm: { $exists: false } },
      { matriculaNorm: null },
      { matriculaNorm: "" }
    ]
  }).toArray();

  if (pendentes.length) {
    const operacoes = pendentes
      .map((doc) => {
        const norm = normMat(doc.matricula);
        return norm
          ? {
              updateOne: {
                filter: { _id: doc._id },
                update: { $set: { matriculaNorm: norm } }
              }
            }
          : null;
      })
      .filter(Boolean);

    if (operacoes.length) {
      await col.bulkWrite(operacoes, { ordered: false });
    }
  }

  try {
    await col.createIndex({ matriculaNorm: 1 }, { unique: true });
  } catch (error) {
    console.warn(
      "Aviso: indice unico nao criado. Existem matriculas repetidas:",
      error.message
    );
  }

  console.log(`MongoDB conectado: ${DB_NAME}.${COLLECTION_NAME}`);

  app.get("/api/health", (req, res) => {
    res.json({ ok: true, banco: `${DB_NAME}.${COLLECTION_NAME}` });
  });

  app.post("/api/admin/login", tentaLogin, (req, res) => {
    if (!req.body || typeof req.body.senha !== "string") {
      registraTentativaIncorreta(req);
      return res.status(400).json({ erro: "Informe a senha" });
    }

    if (!senhaConfere(req.body.senha)) {
      registraTentativaIncorreta(req);
      return res.status(401).json({ erro: "Senha incorreta" });
    }

    tentativas.delete(req.ip || "desconhecido");
    const sessao = criarSessaoAdmin();
    return res.json({ ok: true, token: sessao.token, expiresAt: sessao.expiresAt });
  });

  app.post("/api/admin/logout", exigeAdmin, (req, res) => {
    const token = tokenDoAdmin(req);
    if (token) sessaoAdmin.delete(token);
    res.json({ ok: true });
  });

  app.get("/api/registros/:matricula", async (req, res) => {
    try {
      const norm = normMat(req.params.matricula);
      if (!norm) {
        return res.status(400).json({ erro: "Matricula invalida" });
      }

      const doc = await col.findOne({ matriculaNorm: norm });
      if (!doc) {
        return res.status(404).json({ erro: "Nao encontrada" });
      }

      return res.json(publico(doc));
    } catch (error) {
      console.error("Erro ao consultar registro:", error);
      return res.status(500).json({ erro: "Erro interno" });
    }
  });

  app.get("/api/registros", exigeAdmin, async (req, res) => {
    try {
      const docs = await col.find({}).sort({ matriculaNorm: 1 }).toArray();
      return res.json(docs.map(publico));
    } catch (error) {
      console.error("Erro ao listar registros:", error);
      return res.status(500).json({ erro: "Erro interno" });
    }
  });

  app.post("/api/registros", exigeAdmin, async (req, res) => {
    try {
      const entrada = req.body && req.body.registros;
      if (!Array.isArray(entrada) || !entrada.length || entrada.length > 5000) {
        return res.status(400).json({
          erro: "Envie de 1 a 5000 registros"
        });
      }

      const validos = entrada
        .map(validarRegistro)
        .filter(Boolean);

      if (!validos.length) {
        return res.status(400).json({ erro: "Nenhum registro valido" });
      }

      const resultado = await col.bulkWrite(
        validos.map((registro) => ({
          updateOne: {
            filter: { matriculaNorm: registro.matriculaNorm },
            update: { $set: registro },
            upsert: true
          }
        })),
        { ordered: false }
      );

      return res.json({
        adicionados: resultado.upsertedCount,
        atualizados: resultado.modifiedCount,
        ignorados: entrada.length - validos.length
      });
    } catch (error) {
      console.error("Erro ao salvar registros:", error);
      return res.status(500).json({ erro: "Erro interno" });
    }
  });

  app.delete("/api/registros/:matricula", exigeAdmin, async (req, res) => {
    try {
      const norm = normMat(req.params.matricula);
      if (!norm) {
        return res.status(400).json({ erro: "Matricula invalida" });
      }

      const resultado = await col.deleteOne({ matriculaNorm: norm });
      return res.json({ removidos: resultado.deletedCount });
    } catch (error) {
      console.error("Erro ao remover registro:", error);
      return res.status(500).json({ erro: "Erro interno" });
    }
  });

  app.use((req, res) => {
    res.status(404).json({ erro: "Rota nao encontrada" });
  });

  app.use((error, req, res, next) => {
    console.error(error);
    if (res.headersSent) return next(error);
    return res.status(500).json({ erro: "Erro interno" });
  });

  const server = app.listen(PORT, HOST, () => {
    console.log(`Servidor no ar em http://${HOST}:${PORT}`);
  });

  const encerramento = async () => {
    server.close(async () => {
      await client.close();
      process.exit(0);
    });
  };

  process.once("SIGINT", encerramento);
  process.once("SIGTERM", encerramento);
}

main().catch((error) => {
  console.error("Falha ao iniciar:", error.message);
  process.exit(1);
});