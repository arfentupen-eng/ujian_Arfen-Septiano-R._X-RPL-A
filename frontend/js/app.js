/**
 * app.js - JavaScript frontend Peminjaman Alat
 * Dipakai oleh alat.html, kategori.html, dan peminjaman.html
 *
 * Endpoint backend (server.js) yang dipakai:
 *   GET/POST          /api/alat            PATCH/DELETE  /api/alat/:id
 *   GET/POST          /api/kategori_alat   PATCH/DELETE  /api/kategori_alat/:id
 *   GET/POST          /api/peminjaman      PATCH/DELETE  /api/peminjaman/:id
 */

// Jika dibuka langsung (file://) arahkan ke backend; jika lewat server pakai path relatif
const API = location.port === "5000" ? "/api" : "http://localhost:5000/api";

const $ = (s) => document.querySelector(s);

// ---------- Helper ----------
function info(teks, galat = false) {
  const t = $("#toast");
  if (!t) return;
  t.textContent = teks;
  t.className =
    "fixed bottom-5 right-5 px-4 py-3 rounded-md text-white text-sm " +
    (galat ? "bg-[#B3261E]" : "bg-[#1B2733]");
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.add("hidden"), 3000);
}

async function req(url, opsi) {
  let r;
  try {
    r = await fetch(API + url, opsi);
  } catch {
    throw new Error("Tidak bisa terhubung ke server. Pastikan backend berjalan di localhost:5000.");
  }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Permintaan gagal");
  return d;
}

const kirim = (m, d) => ({
  method: m,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(d),
});

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));

// Ubah nilai tanggal menjadi YYYY-MM-DD sesuai zona waktu setempat
function tgl(v) {
  if (!v) return "";
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  const d = new Date(v);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const tampil = (v) =>
  v
    ? new Date(tgl(v) + "T00:00").toLocaleDateString("id-ID", {
        day: "numeric", month: "short", year: "numeric",
      })
    : "-";

const barisPesan = (kolom, teks, galat = false) =>
  `<tr><td colspan="${kolom}" class="px-4 py-8 text-center ${galat ? "text-[#B3261E]" : "text-slate-500"}">${esc(teks)}</td></tr>`;

// Simpan (POST/PATCH) lalu tutup dialog, tampilkan toast, muat ulang
function pasangForm(path, getEditId, pesan, muat, olahData = (d) => d) {
  $("#form").onsubmit = async (e) => {
    e.preventDefault();
    try {
      const d = olahData(Object.fromEntries(new FormData(e.target)));
      const id = getEditId();
      await req(id ? `${path}/${id}` : path, kirim(id ? "PATCH" : "POST", d));
      $("#dlg").close();
      info(pesan);
      muat();
    } catch (err) {
      info(err.message, true);
    }
  };
}

// ---------- Routing per halaman ----------
document.addEventListener("DOMContentLoaded", () => {
  const batal = $("#batal");
  if (batal && $("#dlg")) batal.onclick = () => $("#dlg").close();

  const path = location.pathname.toLowerCase();
  if (path.includes("kategori")) initKategori();
  else if (path.includes("peminjaman")) initPeminjaman();
  else initAlat();
});

// ============================================================================
// ALAT
// ============================================================================
function initAlat() {
  let alat = [], kategori = [], editId = null;

  async function muat() {
    try {
      [alat, kategori] = await Promise.all([req("/alat"), req("/kategori_alat")]);
      $("[name=id_kategori]").innerHTML = kategori
        .map((k) => `<option value="${k.id}">${esc(k.nama_kategori)}</option>`)
        .join("");
      gambar();
    } catch (e) {
      $("#isi").innerHTML = barisPesan(6, e.message, true);
    }
  }

  function gambar() {
    if (!alat.length) {
      $("#isi").innerHTML = barisPesan(6, 'Belum ada alat. Klik "Tambah alat" untuk memulai.');
      return;
    }
    const nama = (id) => kategori.find((k) => k.id == id)?.nama_kategori ?? "-";
    const warna = {
      Baik: "bg-emerald-100 text-emerald-800",
      "Rusak ringan": "bg-amber-100 text-amber-800",
      "Rusak berat": "bg-red-100 text-red-800",
    };
    $("#isi").innerHTML = alat
      .map(
        (a) => `
      <tr class="border-t border-slate-200">
        <td class="px-4 py-3 font-medium">${esc(a.nama_alat)}</td>
        <td class="px-4 py-3">${esc(nama(a.id_kategori))}</td>
        <td class="px-4 py-3"><span class="px-2 py-0.5 rounded text-xs font-medium ${warna[a.kondisi] ?? "bg-slate-100 text-slate-700"}">${esc(a.kondisi)}</span></td>
        <td class="px-4 py-3 text-right font-semibold ${a.stock == 0 ? "text-[#B3261E]" : ""}">${esc(a.stock)}</td>
        <td class="px-4 py-3">${esc(a.lokasi)}</td>
        <td class="px-4 py-3 text-right whitespace-nowrap">
          <button onclick="ubah(${a.id})" class="text-[#3D5A73] font-medium hover:underline mr-3">Ubah</button>
          <button onclick="hapus(${a.id})" class="text-[#B3261E] font-medium hover:underline">Hapus</button>
        </td>
      </tr>`
      )
      .join("");
  }

  function buka(a) {
    if (!a && !kategori.length) return info("Tambahkan kategori terlebih dahulu", true);
    editId = a?.id ?? null;
    $("#dlgJudul").textContent = a ? "Ubah alat" : "Tambah alat";
    const f = $("#form");
    f.reset();
    if (a) for (const k of ["nama_alat", "id_kategori", "kondisi", "stock", "lokasi"]) f[k].value = a[k] ?? "";
    $("#dlg").showModal();
  }

  window.ubah = (id) => buka(alat.find((a) => a.id == id));
  window.hapus = async (id) => {
    if (!confirm("Hapus alat ini?")) return;
    try {
      await req("/alat/" + id, { method: "DELETE" });
      info("Alat dihapus");
      muat();
    } catch (e) {
      info(e.message, true);
    }
  };

  $("#btnTambah").onclick = () => buka();
  pasangForm("/alat", () => editId, "Alat disimpan", muat, (d) => ({
    ...d,
    id_kategori: Number(d.id_kategori),
    stock: Number(d.stock),
  }));
  muat();
}

// ============================================================================
// KATEGORI
// ============================================================================
function initKategori() {
  let data = [], editId = null;

  async function muat() {
    try {
      data = await req("/kategori_alat");
      $("#isi").innerHTML = data.length
        ? data
            .map(
              (k) => `
          <tr class="border-t border-slate-200">
            <td class="px-4 py-3 font-medium">${esc(k.nama_kategori)}</td>
            <td class="px-4 py-3 text-slate-600">${esc(k.keterangan)}</td>
            <td class="px-4 py-3 text-right whitespace-nowrap">
              <button onclick="ubah(${k.id})" class="text-[#3D5A73] font-medium hover:underline mr-3">Ubah</button>
              <button onclick="hapus(${k.id})" class="text-[#B3261E] font-medium hover:underline">Hapus</button>
            </td>
          </tr>`
            )
            .join("")
        : barisPesan(3, 'Belum ada kategori. Klik "Tambah kategori" untuk memulai.');
    } catch (e) {
      $("#isi").innerHTML = barisPesan(3, e.message, true);
    }
  }

  function buka(k) {
    editId = k?.id ?? null;
    $("#dlgJudul").textContent = k ? "Ubah kategori" : "Tambah kategori";
    const f = $("#form");
    f.reset();
    if (k) {
      f.nama_kategori.value = k.nama_kategori ?? "";
      f.keterangan.value = k.keterangan ?? "";
    }
    $("#dlg").showModal();
  }

  window.ubah = (id) => buka(data.find((k) => k.id == id));
  window.hapus = async (id) => {
    if (!confirm("Hapus kategori ini?")) return;
    try {
      await req("/kategori_alat/" + id, { method: "DELETE" });
      info("Kategori dihapus");
      muat();
    } catch (e) {
      info(e.message, true);
    }
  };

  $("#btnTambah").onclick = () => buka();
  pasangForm("/kategori_alat", () => editId, "Kategori disimpan", muat);
  muat();
}

// ============================================================================
// PEMINJAMAN
// ============================================================================
function initPeminjaman() {
  let pinjam = [], alat = [], editId = null;

  async function muat() {
    try {
      [pinjam, alat] = await Promise.all([req("/peminjaman"), req("/alat")]);
      $("[name=id_alat]").innerHTML = alat
        .map((a) => `<option value="${a.id}">${esc(a.nama_alat)}</option>`)
        .join("");
      gambar();
    } catch (e) {
      $("#isi").innerHTML = barisPesan(5, e.message, true);
    }
  }

  function gambar() {
    if (!pinjam.length) {
      $("#isi").innerHTML = barisPesan(5, 'Belum ada peminjaman. Klik "Tambah peminjaman" untuk mencatat yang pertama.');
      return;
    }
    const nama = (id) => alat.find((a) => a.id == id)?.nama_alat ?? "-";
    const hariIni = tgl(new Date());
    $("#isi").innerHTML = pinjam
      .map((p) => {
        const lewat = tgl(p.tanggal_kembali) < hariIni;
        return `
        <tr class="border-t border-slate-200">
          <td class="px-4 py-3 font-medium">${esc(p.nama_peminjam)}</td>
          <td class="px-4 py-3">${esc(nama(p.id_alat))}</td>
          <td class="px-4 py-3">${tampil(p.tanggal_pinjam)}</td>
          <td class="px-4 py-3 ${lewat ? "text-[#B3261E] font-semibold" : ""}">${tampil(p.tanggal_kembali)}${lewat ? " (lewat)" : ""}</td>
          <td class="px-4 py-3 text-right whitespace-nowrap">
            <button onclick="ubah(${p.id})" class="text-[#3D5A73] font-medium hover:underline mr-3">Ubah</button>
            <button onclick="hapus(${p.id})" class="text-[#B3261E] font-medium hover:underline">Hapus</button>
          </td>
        </tr>`;
      })
      .join("");
  }

  function buka(p) {
    if (!p && !alat.length) return info("Tambahkan alat terlebih dahulu", true);
    editId = p?.id ?? null;
    $("#dlgJudul").textContent = p ? "Ubah peminjaman" : "Tambah peminjaman";
    const f = $("#form");
    f.reset();
    if (p) {
      f.nama_peminjam.value = p.nama_peminjam ?? "";
      f.id_alat.value = p.id_alat;
      f.tanggal_pinjam.value = tgl(p.tanggal_pinjam);
      f.tanggal_kembali.value = tgl(p.tanggal_kembali);
    } else {
      f.tanggal_pinjam.value = tgl(new Date());
    }
    $("#dlg").showModal();
  }

  window.ubah = (id) => buka(pinjam.find((p) => p.id == id));
  window.hapus = async (id) => {
    if (!confirm("Hapus data peminjaman ini?")) return;
    try {
      await req("/peminjaman/" + id, { method: "DELETE" });
      info("Peminjaman dihapus");
      muat();
    } catch (e) {
      info(e.message, true);
    }
  };

  $("#btnTambah").onclick = () => buka();
  pasangForm("/peminjaman", () => editId, "Peminjaman disimpan", muat, (d) => {
    if (d.tanggal_kembali < d.tanggal_pinjam) {
      throw new Error("Tanggal kembali tidak boleh sebelum tanggal pinjam");
    }
    return { ...d, id_alat: Number(d.id_alat) };
  });
  muat();
}