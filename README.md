<div align="center">

# Creative Three.js

**Tarayıcıda çalışan dört küçük dünya: koliler, bir plak çalar ve bir matbaa.**<br>
**Four small worlds that run in the browser: boxes, a turntable and a print shop.**

Hepsi [Three.js](https://threejs.org) ile yapıldı. Kurulum yok, eklenti yok; telefonda da açılır.<br>
All built with [Three.js](https://threejs.org). Nothing to install; they work on phones too.

### [▶ Canlı demo / Live demo](https://yildizdikme.github.io/creative-threejs/)

**[▶ Videoda anlattım / Walkthrough video (Turkish)](https://youtu.be/ockouo_XtNM)**

<img src="docs/vinyl-groove.jpg" alt="Plak iğnesi, şarkının şeklini taşıyan oluğun içinde, 75 kat yakın / The stylus riding a groove shaped by the song, 75× close-up" width="100%">

<sub>Plağın oluğu, 75 kat yakından. Oluğun kıvrımları şarkının ta kendisi. / The record's groove at 75×. The wiggles are the song itself.</sub>

</div>

| | Proje / Project | Aç / Open |
|---|---|---|
| 01 | **Koli · Claude**: kolilerden yapılmış bir portfolyo / a portfolio made of boxes | [demo](https://yildizdikme.github.io/creative-threejs/boxes-claude/) · [kod / code](boxes/claude) |
| 02 | **Koli · Antigravity Neon**: aynı fikrin başka bir yorumu / another take on the same idea | [demo](https://yildizdikme.github.io/creative-threejs/boxes-neon/) · [kod / code](boxes/antigravity-neon) |
| 03 | **Groove · Plak**: istediğin şarkıyı plağa bas / press any song onto a record | [demo](https://yildizdikme.github.io/creative-threejs/vinyl/) · [kod / code](vinyl) |
| 04 | **Baskı Stüdyo · Matbaa**: ambalajını tasarla, 3B gör / design packaging, see it in 3D | [demo](https://yildizdikme.github.io/creative-threejs/print-studio/) · [kod / code](print-studio) |

---

## 01 · Koli · Claude

<img src="docs/boxes-claude-crane.jpg" alt="Vinç pençesi siyah 'THREE.JS?' kolisini masanın üstünde havada taşıyor / The crane claw carrying the black 'THREE.JS?' box in mid-air above the table" width="100%">

<p>
<img src="docs/boxes-claude-drop.jpg" alt="Koliler masaya yağıyor, gölgeleri yere düşüyor / Boxes raining down onto the table, shadows on the floor" width="32%">
<img src="docs/boxes-claude-open.jpg" alt="Vinç kolinin kapaklarını açıyor, içinden kart yükseliyor / The crane opens the flaps and a card rises out of the box" width="32%">
<img src="docs/boxes-claude-card.jpg" alt="Kameraya dönen WebGPU ve TSL bilgi kartı / The WebGPU and TSL fact card turned towards the camera" width="32%">
</p>

<sub>Koliler yağar → vinç birini kapar → kapaklar açılır → kart çıkar. / Boxes fall → the crane grabs one → the flaps open → a card slides out.</sub>

**TR:** Menü yok, koliler var. Her karton koli bir bölüm: tıkla, vinç gelip koliyi kapsın, kameraya çevirsin, kapaklar açılsın ve içinden kart çıksın. Kolileri sürükle, fırlat, birbirine çarptır; her çarpışmanın sesi kolinin boyuna göre değişir. Portfolyo kolilerinin yanında Three.js'i anlatan bilgi kolileri var: "Three.js fizik bilmez", "Gölgenin bedeli", "WebGPU ve TSL" gibi.

**EN:** No menu, just boxes. Every cardboard box is a section: click it and a crane picks it up, turns it towards you, the flaps open and a card slides out. Drag, throw and knock the boxes into each other; every thud is tuned to the size of the box. Next to the portfolio boxes sit fact boxes about Three.js itself: "Three.js doesn't know physics", "The cost of a shadow", "WebGPU and TSL".

- Kartlar Türkçe ve İngilizce. / Cards in Turkish and English.
- Bütün dokular kodla çiziliyor, bütün sesler kodla üretiliyor; tek bir resim ya da ses dosyası yok. / Every texture is drawn and every sound is synthesized in code: no image or audio files.
- Kendi portfolyon için: metinlerin hepsi [`src/content.js`](boxes/claude/src/content.js) içinde. / Make it yours: all text lives in [`src/content.js`](boxes/claude/src/content.js).

## 02 · Koli · Antigravity Neon

<p>
<img src="docs/boxes-neon.jpg" alt="Açık renk zeminde karton koliler ve vinç / Cardboard boxes and a crane on a light floor" width="49%">
<img src="docs/boxes-neon-card.jpg" alt="Açılmış bir koliden çıkan 'Karton nasıl gerçek hissettirir?' kartı / A card asking how cardboard feels real, coming out of an open box" width="49%">
</p>

**TR:** Aynı fikir, başka bir el. Bu sürüm Google Antigravity ile yazıldı. İki sürüm yan yana durunca aynı tarifin nasıl iki farklı yemeğe dönüştüğü görülüyor. Kolinin her yüzü tek bir doku atlasına toplandı; çizim çağrısı 1274'ten 165'e indi.

**EN:** Same idea, different hands. This version was built with Google Antigravity. Side by side, the two show how one recipe turns into two different dishes. Every face of a box is packed into a single texture atlas, which cut draw calls from 1274 to 165.

## 03 · Groove · Plak

<img src="docs/vinyl.jpg" alt="Siyah bir pikapta dönen plak / A record spinning on a black turntable" width="100%">

**TR:** Elinde tutabileceğin bir plak. **İstediğin müziği çalabilirsin:** sağ üstteki *Press your own record* düğmesine bas ya da bilgisayarındaki bir şarkıyı sayfaya sürükleyip bırak. Şarkı birkaç saniyede plağa oyulur ve iğne gerçekten o oluğu okur. Dosyan hiçbir yere yüklenmez, her şey tarayıcında olur. Sayfa ilk açıldığında plakta *First Light Particles* basılı gelir; *Play the record* dediğinde çalmaya başlar.

**EN:** A record you can hold. **Play any music you like:** hit *Press your own record* in the top right or drop a song from your computer anywhere on the page. It is cut into the vinyl in a few seconds, and the needle really reads that groove. Your file never leaves your browser. On first visit the record comes pressed with *First Light Particles*; press *Play the record* and it starts spinning.

| Yap / Do | Ne olur / What happens |
|---|---|
| Plağı tut, ileri geri çek / Grab the record, pull it back and forth | Scratch |
| Kolu sürükle / Drag the tonearm | İğneyi istediğin yere koy / Drop the needle anywhere |
| Fare tekerleği / Scroll | Oluğun içine 75 kata kadar yakınlaş / Zoom into the groove, up to 75× |
| `Tape` / `Groove` (`G`) | Ana kaseti ya da iğnenin oluktan okuduğunu dinle / Hear the master tape, or what the stylus actually reads off the groove |
| `33⅓` / `45` (`3`, `4`) | Devir / Speed |
| `Space` · `R` · `Esc` | Başlat-durdur · yeni kopya bas · yakınlaşmadan çık / Start-stop · press a fresh copy · leave the close-up |

## 04 · Baskı Stüdyo · Matbaa

<p>
<img src="docs/print-studio.jpg" alt="Koyu yeşil, logolu bir postalama kutusunun 3B önizlemesi ve altında açılımı / 3D preview of a dark green branded mailer box with its dieline below" width="49%">
<img src="docs/print-studio-cup.jpg" alt="Logolu karton kahve bardağı ve yay şeklindeki baskı açılımı / A branded paper coffee cup and its arc-shaped print layout" width="49%">
</p>

**TR:** Bir matbaanın web sitesinde olmasını isteyeceğin şey. Ürünü seç (postalama kutusu, ürün kutusu, koli, kahve bardağı, kâğıt çanta, pizza kutusu), logonu yükle, ölçüleri ve malzemeyi (kraft, beyaz mat, parlak lak, metalik yaldız, soft-touch) ayarla. Kutu 3B olarak katlanıp açılır, fiyat anında hesaplanır. Bitince baskıya hazır açılımı SVG, önizlemeyi PNG olarak indir ya da müşterine link gönder. Yüklediğin görsel cihazından çıkmaz.

**EN:** What you'd want on a print shop's website. Pick a product (mailer, carton, shipping box, coffee cup, paper bag, pizza box), upload your logo, set the size and material (kraft, white matte, gloss, metallic foil, soft-touch). The box folds and unfolds in 3D and the price updates instantly. When you're done, download the print-ready dieline as SVG and the mockup as PNG, or send your client a link. Your artwork never leaves your device.

## Telefonda / On a phone

<p align="center">
<img src="docs/phone-boxes.jpg" alt="Koli projesi telefonda / The box project on a phone" width="30%">
<img src="docs/phone-vinyl.jpg" alt="Plak projesi telefonda / The record project on a phone" width="30%">
<img src="docs/phone-print-studio.jpg" alt="Matbaa projesi telefonda / The print studio on a phone" width="30%">
</p>

---

## Three.js ile yapıldı / Built with Three.js

| Proje / Project | Three.js | Yanında / Alongside |
|---|---|---|
| Koli · Claude | r174 | cannon-es (fizik / physics), Web Audio, Vite |
| Koli · Antigravity Neon | r174 | cannon-es, Web Audio, Vite |
| Groove · Plak | r187 | Web Audio, Vite |
| Baskı Stüdyo · Matbaa | r170 | Derleme yok, CDN'den gelir / no build step, loaded from a CDN |

### Performans / Performance

- **Yükleme / Loading:** Yükleme ekranı ilk karede görünür; shader'lar o sırada derlenir, böylece sahne açılınca takılmaz. / The loader shows on the very first frame and shaders compile behind it, so the scene doesn't stutter when it opens.
- **Telefon / Phones:** Piksel oranı en fazla 1.5; kare hızı düşerse çözünürlük kendiliğinden azalır, toparlanınca geri çıkar. Gölge haritaları küçülür. / Pixel ratio is capped at 1.5 and drops by itself when frames get slow, then climbs back. Shadow maps shrink.
- **Matbaa:** Sahne yalnızca bir şey değişince çizilir; boştayken ekran kartı hiç çalışmaz. / Draws only when something changes; idle means zero GPU work.
- **Plak:** Şarkı akışla iner, ilerleme çubuğu gerçektir. / The song streams in and the progress bar is real.

## Çalıştır / Run

Vite projeleri / Vite projects (`vinyl`, `boxes/claude`, `boxes/antigravity-neon`):

```bash
cd vinyl
npm install
npm run dev
```

Matbaa derleme istemez / Matbaa needs no build:

```bash
cd print-studio && python3 -m http.server 5197
```

Hepsini tek sitede (`_site/`) toplamak için / To build everything into one site (`_site/`):

```bash
./scripts/build-site.sh
```

`main` dalına her push'ta [GitHub Actions](.github/workflows/pages.yml) hepsini derleyip GitHub Pages'e koyar.<br>
Every push to `main` builds all four and publishes them to GitHub Pages.

## Lisans / License

Kod [MIT lisansı](LICENSE) ile açık. Yazı tipleri ve ses dosyaları kendi lisanslarıyla gelir. Three.js ve cannon-es de MIT lisanslıdır.<br>
The code is released under the [MIT License](LICENSE). Fonts and audio files keep their own licenses. Three.js and cannon-es are MIT licensed too.
