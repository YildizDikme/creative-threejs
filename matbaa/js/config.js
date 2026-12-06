// ============================================================================
//  ÖRNEK FİYATLAR — Bu değerler yalnızca demo içindir.
//  Matbaanız kendi m² fiyatlarını, kurulum/kalıp bedellerini, adet
//  indirimlerini ve teslim sürelerini buraya girerek teklif panelini
//  kendi fiyat listesine bağlayabilir. Tüm tutarlar KDV hariçtir.
// ============================================================================
export const FIYAT_AYARLARI = {
  etiket: 'örnek fiyatlar',
  paraBirimi: 'TRY',
  kdvOrani: 0.20,
  fireOrani: 0.08,            // levha firesi (açılım dikdörtgeninin üzerine)
  baskiM2: 9.5,               // m² başına baskı (CMYK) maliyeti
  urunler: {
    mailer: { m2Fiyat: 34, kurulum: 2400, temelGun: 7 },   // E-dalga oluklu
    carton: { m2Fiyat: 26, kurulum: 1900, temelGun: 6 },   // 350 g/m² bristol
    koli:   { m2Fiyat: 22, kurulum: 2900, temelGun: 8 },   // B-dalga oluklu
    bag:    { m2Fiyat: 18, kurulum: 2600, temelGun: 9, adetEk: 1.9 }, // 100 g kraft + saplar
    cup:    { m2Fiyat: 31, kurulum: 3200, temelGun: 10, adetEk: 0.22 }, // PE kaplı karton + taban
    pizza:  { m2Fiyat: 24, kurulum: 2100, temelGun: 6 },
  },
  malzemeCarpani: { kraft: 0.92, mat: 1.0, lak: 1.18, yaldiz: 1.55, soft: 1.38 },
  malzemeEkGun:   { kraft: 0, mat: 0, lak: 1, yaldiz: 3, soft: 2 },
  // [en az adet, birim maliyet çarpanı]
  adetIndirimi: [[1, 1.0], [300, 0.86], [1000, 0.72], [3000, 0.62], [5000, 0.56], [10000, 0.5]],
  // [en az adet, ek iş günü]
  adetEkGun: [[1, 0], [1000, 1], [5000, 3], [10000, 5]],
  hazirAdetler: [100, 500, 1000, 5000],
};
