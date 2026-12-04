const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { rateLimit } = require("express-rate-limit");
const { XMLParser, XMLValidator } = require("fast-xml-parser");
const pool = require("./database");

const app = express();
const PORT = Number(process.env.PORT || 3001);
const NAMESPACE = "http://tempuri.org/";
const TOKEN_COOKIE = "gestion_session";
const SESSION_SECONDS = 8 * 60 * 60;
const jwtSecret = process.env.JWT_SECRET;
const allowedOrigins = (process.env.FRONTEND_ORIGINS ||
  "http://localhost:5173,http://127.0.0.1:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

if (!jwtSecret || jwtSecret.length < 32) {
  throw new Error("JWT_SECRET doit contenir au moins 32 caractères.");
}

app.disable("x-powered-by");
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
      return;
    }
    callback(new Error("Origine non autorisée"));
  },
  credentials: true,
  methods: ["POST", "OPTIONS"],
  allowedHeaders: ["Content-Type", "SOAPAction"],
}));

const parser = new XMLParser({
  removeNSPrefix: true,
  ignoreAttributes: true,
  parseTagValue: false,
  trimValues: true,
  processEntities: false,
});

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function soapResponse(operation, result) {
  return `<?xml version="1.0" encoding="UTF-8"?>
  <soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
    <soap:Body>
      <${operation}Response xmlns="${NAMESPACE}">
        <${operation}Result>${escapeXml(JSON.stringify(result))}</${operation}Result>
      </${operation}Response>
    </soap:Body>
  </soap:Envelope>`;
}

function soapFault(message) {
  return `<?xml version="1.0" encoding="UTF-8"?>
  <soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
    <soap:Body>
      <soap:Fault>
        <faultcode>soap:Server</faultcode>
        <faultstring>${escapeXml(message)}</faultstring>
      </soap:Fault>
    </soap:Body>
  </soap:Envelope>`;
}

function getParam(params, name) {
  const value = params?.[name];
  if (value === undefined || value === null || typeof value === "object") {
    return "";
  }
  return String(value).trim();
}

function requireText(params, name, label, maxLength = 120) {
  const value = getParam(params, name);
  if (!value || value.length > maxLength) {
    throw new Error(`${label} obligatoire (maximum ${maxLength} caractères).`);
  }
  return value;
}

function requireId(value, label) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new Error(`ID ${label} invalide.`);
  }
  return id;
}

function getCookie(req, name) {
  const cookies = req.headers.cookie || "";
  for (const cookie of cookies.split(";")) {
    const separator = cookie.indexOf("=");
    if (separator < 0 || cookie.slice(0, separator).trim() !== name) continue;
    return decodeURIComponent(cookie.slice(separator + 1).trim());
  }
  return "";
}

async function currentUser(req) {
  let claims;
  try {
    const token = getCookie(req, TOKEN_COOKIE);
    if (!token) return null;
    claims = jwt.verify(token, jwtSecret);
  } catch {
    return null;
  }
  if (typeof claims !== "object" || !claims.sub ||
      !Number.isSafeInteger(Number(claims.sub))) return null;
  const [accounts] = await pool.execute(
    "SELECT id, email, role FROM users WHERE id = ? LIMIT 1",
    [Number(claims.sub)]
  );
  const account = accounts[0];
  if (!account || account.email !== claims.email || account.role !== claims.role) {
    return null;
  }
  return account;
}

function setSessionCookie(res, token) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.append(
    "Set-Cookie",
    `${TOKEN_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/soap; Max-Age=${SESSION_SECONDS}${secure}`
  );
}

function clearSessionCookie(res) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.append(
    "Set-Cookie",
    `${TOKEN_COOKIE}=; HttpOnly; SameSite=Strict; Path=/soap; Max-Age=0${secure}`
  );
}

function assertAuthenticated(user) {
  if (!user) {
    const error = new Error("Authentification requise.");
    error.status = 401;
    throw error;
  }
}

function assertAdmin(user) {
  assertAuthenticated(user);
  if (user.role !== "admin") {
    const error = new Error("Accès réservé à l'administrateur.");
    error.status = 403;
    throw error;
  }
}

const soapLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  handler(_req, res) {
    res.status(429).type("text/xml").send(soapFault("Trop de requêtes. Réessayez plus tard."));
  },
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler(_req, res) {
    res.status(429).type("text/xml").send(soapFault("Trop de tentatives de connexion. Réessayez plus tard."));
  },
});

function conditionalLoginLimit(req, res, next) {
  if (typeof req.body === "string" &&
      /<(?:[A-Za-z_][\w.-]*:)?login(?:\s|>)/i.test(req.body)) {
    loginLimiter(req, res, next);
    return;
  }
  next();
}

app.get("/health", (_req, res) => res.status(200).json({ status: "ok" }));

app.post(
  "/soap",
  express.text({ type: ["text/xml", "application/soap+xml"], limit: "100kb" }),
  soapLimiter,
  conditionalLoginLimit,
  async (req, res) => {
    res
      .set("Content-Type", "text/xml; charset=utf-8")
      .set("Cache-Control", "no-store");
    try {
      if (typeof req.body !== "string" || !req.body.trim()) {
        const error = new Error("Requête SOAP vide ou Content-Type invalide.");
        error.status = 400;
        throw error;
      }
      if (/<!DOCTYPE|<!ENTITY/i.test(req.body)) {
        const error = new Error("Les déclarations XML ne sont pas autorisées.");
        error.status = 400;
        throw error;
      }
      const validation = XMLValidator.validate(req.body);
      if (validation !== true) {
        const error = new Error("Document XML invalide.");
        error.status = 400;
        throw error;
      }

      const parsed = parser.parse(req.body);
      const body = parsed.Envelope?.Body;
      if (!body || typeof body !== "object") {
        const error = new Error("SOAP Body introuvable.");
        error.status = 400;
        throw error;
      }
      const operations = Object.keys(body);
      if (operations.length !== 1) {
        const error = new Error("La requête doit contenir une seule opération SOAP.");
        error.status = 400;
        throw error;
      }
      const operation = operations[0];
      const params = body[operation];
      const user = await currentUser(req);

      let result;
      switch (operation) {
        case "login": {
          const email = requireText(params, "email", "Email", 254).toLowerCase();
          const password = requireText(params, "password", "Mot de passe", 72);
          const requestedRole = requireText(params, "role", "Rôle", 20);
          if (Buffer.byteLength(password, "utf8") > 72) {
            throw new Error("Mot de passe trop long.");
          }
          const [rows] = await pool.execute(
            "SELECT id, email, password_hash, role FROM users WHERE email = ? LIMIT 1",
            [email]
          );
          const account = rows[0];
          const passwordMatches = account
            ? await bcrypt.compare(password, account.password_hash)
            : false;
          if (!passwordMatches || account.role !== requestedRole) {
            const error = new Error("Identifiants ou rôle incorrects.");
            error.status = 401;
            throw error;
          }
          const sessionToken = jwt.sign(
            { email: account.email, role: account.role },
            jwtSecret,
            { subject: String(account.id), expiresIn: SESSION_SECONDS }
          );
          setSessionCookie(res, sessionToken);
          result = { id: account.id, email: account.email, role: account.role };
          break;
        }

        case "logout":
          clearSessionCookie(res);
          result = { success: true };
          break;

        case "authStatus":
          result = user;
          break;

        case "getEtudiants": {
          assertAdmin(user);
          const [rows] = await pool.query(
            "SELECT id, nom, prenom, email, classe FROM etudiants ORDER BY id DESC"
          );
          result = rows;
          break;
        }

        case "addEtudiant": {
          assertAdmin(user);
          const nom = requireText(params, "nom", "Nom");
          const prenom = requireText(params, "prenom", "Prénom");
          const email = requireText(params, "email", "Email", 254).toLowerCase();
          const classe = requireText(params, "classe", "Classe");
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            throw new Error("Adresse email invalide.");
          }
          const [insert] = await pool.execute(
            "INSERT INTO etudiants (nom, prenom, email, classe) VALUES (?, ?, ?, ?)",
            [nom, prenom, email, classe]
          );
          result = { success: true, id: insert.insertId };
          break;
        }

        case "updateEtudiant": {
          assertAdmin(user);
          const id = requireId(getParam(params, "id"), "étudiant");
          const nom = requireText(params, "nom", "Nom");
          const prenom = requireText(params, "prenom", "Prénom");
          const email = requireText(params, "email", "Email", 254).toLowerCase();
          const classe = requireText(params, "classe", "Classe");
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            throw new Error("Adresse email invalide.");
          }
          const [update] = await pool.execute(
            "UPDATE etudiants SET nom=?, prenom=?, email=?, classe=? WHERE id=?",
            [nom, prenom, email, classe, id]
          );
          result = { success: true, affectedRows: update.affectedRows };
          break;
        }

        case "deleteEtudiant": {
          assertAdmin(user);
          const id = requireId(getParam(params, "id"), "étudiant");
          const [deleted] = await pool.execute("DELETE FROM etudiants WHERE id=?", [id]);
          result = { success: true, affectedRows: deleted.affectedRows };
          break;
        }

        case "getEnseignants": {
          assertAdmin(user);
          const [rows] = await pool.query(
            "SELECT id, nom, prenom, email, specialite FROM enseignants ORDER BY id DESC"
          );
          result = rows;
          break;
        }

        case "addEnseignant": {
          assertAdmin(user);
          const nom = requireText(params, "nom", "Nom");
          const prenom = requireText(params, "prenom", "Prénom");
          const email = requireText(params, "email", "Email", 254).toLowerCase();
          const specialite = getParam(params, "specialite") || null;
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            throw new Error("Adresse email invalide.");
          }
          const [insert] = await pool.execute(
            "INSERT INTO enseignants (nom, prenom, email, specialite) VALUES (?, ?, ?, ?)",
            [nom, prenom, email, specialite]
          );
          result = { success: true, id: insert.insertId };
          break;
        }

        case "updateEnseignant": {
          assertAdmin(user);
          const id = requireId(getParam(params, "id"), "enseignant");
          const nom = requireText(params, "nom", "Nom");
          const prenom = requireText(params, "prenom", "Prénom");
          const email = requireText(params, "email", "Email", 254).toLowerCase();
          const specialite = getParam(params, "specialite") || null;
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            throw new Error("Adresse email invalide.");
          }
          const [update] = await pool.execute(
            "UPDATE enseignants SET nom=?, prenom=?, email=?, specialite=? WHERE id=?",
            [nom, prenom, email, specialite, id]
          );
          result = { success: true, affectedRows: update.affectedRows };
          break;
        }

        case "deleteEnseignant": {
          assertAdmin(user);
          const id = requireId(getParam(params, "id"), "enseignant");
          const [deleted] = await pool.execute("DELETE FROM enseignants WHERE id=?", [id]);
          result = { success: true, affectedRows: deleted.affectedRows };
          break;
        }

        case "getMatieres": {
          assertAdmin(user);
          const [rows] = await pool.query(
            `SELECT m.id, m.nom, m.coefficient, m.enseignant_id,
                    e.nom AS enseignant_nom, e.prenom AS enseignant_prenom
             FROM matieres m
             LEFT JOIN enseignants e ON e.id = m.enseignant_id
             ORDER BY m.id DESC`
          );
          result = rows;
          break;
        }

        case "addMatiere":
        case "updateMatiere": {
          assertAdmin(user);
          const id = operation === "updateMatiere"
            ? requireId(getParam(params, "id"), "matière")
            : null;
          const nom = requireText(params, "nom", "Nom");
          const coefficient = Number(getParam(params, "coefficient"));
          const enseignantValue = getParam(params, "enseignant_id");
          const enseignantId = enseignantValue ? requireId(enseignantValue, "enseignant") : null;
          if (!Number.isFinite(coefficient) || coefficient <= 0 || coefficient > 100) {
            throw new Error("Coefficient invalide.");
          }
          if (id === null) {
            const [insert] = await pool.execute(
              "INSERT INTO matieres (nom, coefficient, enseignant_id) VALUES (?, ?, ?)",
              [nom, coefficient, enseignantId]
            );
            result = { success: true, id: insert.insertId };
          } else {
            const [update] = await pool.execute(
              "UPDATE matieres SET nom=?, coefficient=?, enseignant_id=? WHERE id=?",
              [nom, coefficient, enseignantId, id]
            );
            result = { success: true, affectedRows: update.affectedRows };
          }
          break;
        }

        case "deleteMatiere": {
          assertAdmin(user);
          const id = requireId(getParam(params, "id"), "matière");
          const [deleted] = await pool.execute("DELETE FROM matieres WHERE id=?", [id]);
          result = { success: true, affectedRows: deleted.affectedRows };
          break;
        }

        case "getNotes": {
          assertAdmin(user);
          const [rows] = await pool.query(
            `SELECT n.id, n.etudiant_id, n.matiere_id, n.note,
                    e.nom AS etudiant_nom, e.prenom AS etudiant_prenom,
                    m.nom AS matiere_nom
             FROM notes n
             JOIN etudiants e ON e.id = n.etudiant_id
             JOIN matieres m ON m.id = n.matiere_id
             ORDER BY n.id DESC`
          );
          result = rows;
          break;
        }

        case "addNote":
        case "updateNote": {
          assertAdmin(user);
          const id = operation === "updateNote"
            ? requireId(getParam(params, "id"), "note")
            : null;
          const etudiantId = requireId(getParam(params, "etudiant_id"), "étudiant");
          const matiereId = requireId(getParam(params, "matiere_id"), "matière");
          const noteValue = getParam(params, "note");
          const note = Number(noteValue);
          if (!noteValue || !Number.isFinite(note) || note < 0 || note > 20) {
            throw new Error("La note doit être comprise entre 0 et 20.");
          }
          if (id === null) {
            const [insert] = await pool.execute(
              "INSERT INTO notes (etudiant_id, matiere_id, note) VALUES (?, ?, ?)",
              [etudiantId, matiereId, note]
            );
            result = { success: true, id: insert.insertId };
          } else {
            const [update] = await pool.execute(
              "UPDATE notes SET etudiant_id=?, matiere_id=?, note=? WHERE id=?",
              [etudiantId, matiereId, note, id]
            );
            result = { success: true, affectedRows: update.affectedRows };
          }
          break;
        }

        case "deleteNote": {
          assertAdmin(user);
          const id = requireId(getParam(params, "id"), "note");
          const [deleted] = await pool.execute("DELETE FROM notes WHERE id=?", [id]);
          result = { success: true, affectedRows: deleted.affectedRows };
          break;
        }

        default: {
          const error = new Error("Opération SOAP inconnue.");
          error.status = 400;
          throw error;
        }
      }

      res.send(soapResponse(operation, result));
    } catch (error) {
      const status = error.status || (error.code === "ER_DUP_ENTRY" ? 409 : 500);
      if (status >= 500) {
        console.error("Erreur SOAP:", error);
      }
      const message = status >= 500
        ? "Erreur interne du serveur."
        : error.message;
      res.status(status).send(soapFault(message));
    }
  }
);

app.use((error, req, res, next) => {
  if (req.path !== "/soap") {
    next(error);
    return;
  }
  const status = error.status || 400;
  if (status >= 500) console.error("Erreur de requête SOAP:", error);
  res
    .status(status)
    .set("Content-Type", "text/xml; charset=utf-8")
    .send(soapFault(status === 413 ? "Requête SOAP trop volumineuse." : "Requête SOAP invalide."));
});

async function start() {
  const required = ["DB_USER", "DB_PASSWORD", "BOOTSTRAP_ADMIN_EMAIL", "BOOTSTRAP_ADMIN_PASSWORD"];
  const missing = required.filter((name) => process.env[name] === undefined || process.env[name] === "");
  if (missing.length) {
    throw new Error(`Variables d'environnement manquantes: ${missing.join(", ")}.`);
  }
  const adminPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  const passwordIsStrong =
    adminPassword.length >= 16 &&
    Buffer.byteLength(adminPassword, "utf8") <= 72 &&
    /[a-z]/.test(adminPassword) &&
    /[A-Z]/.test(adminPassword) &&
    /\d/.test(adminPassword) &&
    /[^A-Za-z0-9]/.test(adminPassword);
  if (!passwordIsStrong) {
    throw new Error(
      "BOOTSTRAP_ADMIN_PASSWORD doit faire 16 à 72 octets et contenir une minuscule, une majuscule, un chiffre et un symbole."
    );
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(process.env.BOOTSTRAP_ADMIN_EMAIL)) {
    throw new Error("BOOTSTRAP_ADMIN_EMAIL invalide.");
  }

  await pool.query("SELECT 1");
  const passwordHash = await bcrypt.hash(process.env.BOOTSTRAP_ADMIN_PASSWORD, 12);
  await pool.execute(
    `INSERT IGNORE INTO users (email, password_hash, role)
     VALUES (?, ?, 'admin')`,
    [process.env.BOOTSTRAP_ADMIN_EMAIL.toLowerCase(), passwordHash]
  );
  const [accounts] = await pool.execute(
    "SELECT role FROM users WHERE email = ? LIMIT 1",
    [process.env.BOOTSTRAP_ADMIN_EMAIL.toLowerCase()]
  );
  if (accounts[0]?.role !== "admin") {
    throw new Error("L’email administrateur initial est déjà utilisé par un autre rôle.");
  }

  app.listen(PORT, () => {
    console.log(`Serveur SOAP disponible sur http://localhost:${PORT}/soap`);
  });
}

start().catch((error) => {
  console.error("Impossible de démarrer le serveur:", error.message);
  process.exitCode = 1;
});
