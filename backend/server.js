/**
 * server.js - Backend Express untuk Peminjaman Alat
 * Jalankan: node server.js  (default http://localhost:5000)
 */
require("dotenv").config();
const express = require("express");
const path = require("path");
const pool = require("./db");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(express.json());

// Izinkan akses jika HTML dibuka langsung dari file:// (origin "null")
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Headers", "Content-Type");
  res.header("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

// Sajikan file HTML & app.js dari folder yang sama
app.use(express.static(path.join(__dirname, "..", "frontend"), { index: false }));
app.get("/", (req, res) => res.redirect("/alat.html"));
// ---------------------------------------------------------------------------
// Pembuat CRUD generik: tabel + kolom yang diizinkan + validasi
// ---------------------------------------------------------------------------
function crud(rute, tabel, kolom, wajib, urut) {
  const r = express.Router();

  // Ambil hanya kolom yang diizinkan; string kosong menjadi NULL
  const bersihkan = (body) => {
    const d = {};
    for (const k of kolom) {
      if (body[k] !== undefined) d[k] = body[k] === "" ? null : body[k];
    }
    return d;
  };

  const tangani = (res, err) => {
    if (err.code === "23503") {
      return res.status(409).json({
        error: "Data masih dipakai data lain atau referensinya tidak ditemukan",
      });
    }
    if (err.code === "23505") return res.status(409).json({ error: "Data sudah ada" });
    if (err.code === "22P02" || err.code === "22007" || err.code === "23514") {
      return res.status(400).json({ error: "Isi data tidak valid" });
    }
    console.error(err.message);
    res.status(500).json({ error: "Kesalahan pada server" });
  };

  r.get("/", async (req, res) => {
    try {
      const { rows } = await pool.query(`SELECT * FROM ${tabel} ORDER BY ${urut}`);
      res.json(rows);
    } catch (e) { tangani(res, e); }
  });

  r.post("/", async (req, res) => {
    const d = bersihkan(req.body);
    for (const k of wajib) {
      if (d[k] === undefined || d[k] === null) {
        return res.status(400).json({ error: `Kolom ${k} wajib diisi` });
      }
    }
    const kunci = Object.keys(d);
    if (!kunci.length) return res.status(400).json({ error: "Data kosong" });
    try {
      const { rows } = await pool.query(
        `INSERT INTO ${tabel} (${kunci.join(",")})
         VALUES (${kunci.map((_, i) => "$" + (i + 1)).join(",")}) RETURNING *`,
        kunci.map((k) => d[k])
      );
      res.status(201).json(rows[0]);
    } catch (e) { tangani(res, e); }
  });

  r.patch("/:id", async (req, res) => {
    const d = bersihkan(req.body);
    for (const k of wajib) {
      if (k in d && d[k] === null) {
        return res.status(400).json({ error: `Kolom ${k} wajib diisi` });
      }
    }
    const kunci = Object.keys(d);
    if (!kunci.length) return res.status(400).json({ error: "Tidak ada data untuk diubah" });
    try {
      const { rows } = await pool.query(
        `UPDATE ${tabel} SET ${kunci.map((k, i) => `${k}=$${i + 1}`).join(",")}
         WHERE id=$${kunci.length + 1} RETURNING *`,
        [...kunci.map((k) => d[k]), req.params.id]
      );
      if (!rows.length) return res.status(404).json({ error: "Data tidak ditemukan" });
      res.json(rows[0]);
    } catch (e) { tangani(res, e); }
  });

  r.delete("/:id", async (req, res) => {
    try {
      const { rowCount } = await pool.query(`DELETE FROM ${tabel} WHERE id=$1`, [req.params.id]);
      if (!rowCount) return res.status(404).json({ error: "Data tidak ditemukan" });
      res.json({ ok: true });
    } catch (e) { tangani(res, e); }
  });

  app.use("/api/" + rute, r);
}

crud("kategori_alat", "kategori_alat",
  ["nama_kategori", "keterangan"], ["nama_kategori"], "nama_kategori");

crud("alat", "alat",
  ["nama_alat", "id_kategori", "kondisi", "stock", "lokasi"],
  ["nama_alat", "id_kategori"], "nama_alat");

crud("peminjaman", "peminjaman",
  ["nama_peminjam", "id_alat", "tanggal_pinjam", "tanggal_kembali"],
  ["nama_peminjam", "id_alat", "tanggal_pinjam", "tanggal_kembali"],
  "tanggal_kembali");

// Rute /api yang tidak dikenal
app.use("/api", (req, res) => res.status(404).json({ error: "Endpoint tidak ditemukan" }));

app.listen(PORT, () => console.log(`Server berjalan di http://localhost:${PORT}`));