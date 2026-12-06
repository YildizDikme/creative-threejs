# Koli · Three.js portfolyo / A Three.js portfolio in boxes

Menü yok, koliler var. Her karton kutu bir bölüm: tıkla, vinç gelip kutuyu kapsın, kameraya çevirsin, kapaklar açılsın ve içinden kart çıksın. Kutuları sürükle, fırlat, birbirine çarptır.
Portfolyo kolilerinin yanında 8 tane **Three.js bilgi kolisi** var (Türkçe + İngilizce).

No menu, just boxes. Every cardboard box is a section: click it and a crane picks it up, turns it towards the camera, the flaps open and a card slides out. Drag, throw and knock the boxes into each other.
Next to the portfolio boxes there are 8 **Three.js fact boxes** (Turkish + English).

## Çalıştır / Run

```bash
npm install
npm run dev
npm run dev:phone
npm run build
```

`dev` → http://127.0.0.1:5190 · `dev:phone` → aynı ağdaki telefondan aç / open from a phone on the same network · `build` → `dist/` (göreli yollar, her statik sunucuda çalışır / relative paths, any static host)

`?stats` ekle → FPS, çizim çağrısı, üçgen sayısı ve piksel oranı görünür (video için).
Add `?stats` → shows FPS, draw calls, triangle count and pixel ratio (handy for recordings).

## İçerik / Content

Bütün metinler tek dosyada: [`src/content.js`](src/content.js). Kodun geri kalanına dokunmadan doldurulabilir.
All text lives in one file: [`src/content.js`](src/content.js). Fill it in without touching the rest of the code.

- `{ tr, en }` → iki dilli alan / bilingual field
- `{r}` → Three.js sürümü / revision, `{calls}` → canlı çizim çağrısı / live draw calls, `{kutu}` → koli sayısı / box count
- Yeni koli eklemek için diziye yeni bir nesne ekle; boyut/renk `src/main.js` içindeki `SPEC_BY_ID`'den gelir (yoksa varsayılan).
  To add a box, append an object to the array; size/colour come from `SPEC_BY_ID` in `src/main.js` (or a default).

## Nasıl yapıldı / How it's built

| | |
|---|---|
| Çizim / Rendering | Three.js r174, `WebGLRenderer`, NeutralToneMapping, tek gölgeli güneş ışığı + sahte (blob) temas gölgeleri |
| Fizik / Physics | cannon-es: kutular, görünmez duvarlar (kameranın gördüğü yamuğa göre), sürükleme eklemi, vinç pençesi |
| Dokular / Textures | Hepsi çalışma anında Canvas 2D ile çiziliyor; **her koli tek bir doku atlası + birleştirilmiş geometri** → koli başına ~5 çizim çağrısı |
| Ses / Audio | Web Audio ile sentez; ses dosyası yok / synthesized, no audio files |
| Vinç halatı / Rope | 22 noktalı Verlet + her kare yeniden bükülen tüp geometrisi |
| Performans | Telefonda piksel oranı ≤ 1.5, FPS düşerse kendiliğinden azalır; küçük atlaslar; yükleme her koliden sonra bir kare bekler |

Dosyalar / Files: `src/main.js` (sahne, girdi, döngü), `src/box.js` (koli), `src/crane.js` (vinç), `src/card.js` (DOM kart), `src/textures.js` (Canvas dokuları), `src/audio.js`, `src/fx.js`, `src/lights.js`, `src/style.css`.

## Bağımlılıklar / Dependencies

Three.js ve cannon-es MIT lisanslıdır. / Three.js and cannon-es are MIT licensed.
