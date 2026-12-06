# Antigravity Neon · Kutu Arşivi

Gemini'nin (Antigravity) yaptığı koli portfolyosu. Tasarım notları: [`DESIGN.md`](DESIGN.md).
The box portfolio built by Gemini in Antigravity. Design notes: [`DESIGN.md`](DESIGN.md).

```bash
npm install
npm run dev
npm run build
```

`dev` → http://127.0.0.1:5195 · `build` → `dist/`

Metinler / Texts: [`src/content.js`](src/content.js) · Işık / Lights: [`src/lights.js`](src/lights.js)

## Sonradan yapılan düzeltmeler / Later fixes

- **Yükleme ekranı / Loader:** fontlar → zemin → kutular (her kare bir kutu) → shader'lar arka planda derlenir (`compileAsync`) → yükleyici kalkar → şelale başlar. Kritik stil HTML'de, ilk karede biçimsiz metin görünmez.
- **Çizim çağrısı / Draw calls:** her kutunun yüz dokuları tek atlasta, gövde ve kapaklar birleştirilmiş geometri → ~1270'ten ~165'e. Kabartma haritası orijinal UV'den (`uv1`) okunur, görünüş aynı.
- **Mobil / Mobile:** dokular telefonda %60 boyutta, piksel oranı en fazla 1.5 ve FPS düşerse kendiliğinden azalır; dokular yükleme sırasında GPU'ya yüklenir, düşüşte takılma olmaz.
- **Font geç gelirse / Late fonts:** dokular yalnızca o durumda bir kez yeniden çizilir (önceden her açılışta bütün dokular ikinci kez çiziliyordu).
