const mysql = require("mysql2/promise");

if (process.env.DB_USER === undefined || process.env.DB_PASSWORD === undefined) {
  throw new Error("DB_USER et DB_PASSWORD doivent être définis dans l'environnement.");
}

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || "gestion_etudiants",
  waitForConnections: true,
  connectionLimit: 10,
  enableKeepAlive: true,
});

module.exports = pool;