/**
 * afterSign hook — dijalankan electron-builder setelah proses signing.
 * Di sini kita tidak melakukan signing (Jalur A), tapi kita bisa
 * menambahkan logika post-build jika diperlukan nanti.
 */
exports.default = async function afterSign(context) {
  // Jalur A: tidak ada code signing.
  // Hook ini sengaja dibiarkan kosong — siap diisi jika suatu saat
  // ingin menambahkan EV certificate signing di masa depan.
  console.log(`[afterSign] Build selesai: ${context.appOutDir}`);
};
