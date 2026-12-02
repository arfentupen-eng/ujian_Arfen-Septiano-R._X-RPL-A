require("dotenv").config(); // Membaca file .env
const { Pool, types } = require("pg");

// Kolom bertipe DATE dikirim apa adanya ("2026-12-02"), tanpa pergeseran zona waktu
types.setTypeParser(1082, (v) => v);

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
});

// Galat pada koneksi yang sedang menganggur: cukup dicatat, server tetap berjalan
pool.on("error", (err) => {
  console.error("Error tidak terduga pada database", err.message);
});

module.exports = pool;