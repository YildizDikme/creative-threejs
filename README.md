# Three.js projeleri / Three.js projects

Tarayıcıda çalışan dört Three.js projesi; hepsi telefonda da açılır.
Four Three.js projects that run in the browser, phones included.

| | Proje / Project | Klasör / Folder | Yerel port | Ne yapıyor / What it does |
|---|---|---|---|---|
| 01 | **Koli · Claude** | [`kutu/claude`](kutu/claude) | 5190 | Menü yerine karton koliler: vinç kutuyu kapar, kapaklar açılır, içinden kart çıkar. / A portfolio of cardboard boxes and a crane. |
| 02 | **Koli · Antigravity Neon** | [`kutu/antigravity-neon`](kutu/antigravity-neon) | 5195 | Aynı fikrin başka bir yorumu. / Another take on the same idea. |
| 03 | **Groove · Plak** | [`plak`](plak) | 5196 | Gerçek oluklu plak çalar: şarkıyı plağa bas, iğneyi indir. / A turntable with a real groove. |
| 04 | **Baskı Stüdyo · Matbaa** | [`matbaa`](matbaa) | 5197 | Ambalaj tasarla, 3B önizle, açılımı indir. / Design packaging, preview it in 3D, export the dieline. |

## Çalıştır / Run

Vite projeleri (01–03):

```bash
cd plak            # ya da kutu/claude, kutu/antigravity-neon
npm install
npm run dev
```

Matbaa derleme istemez; herhangi bir statik sunucu yeterli. / Matbaa needs no build; any static server works:

```bash
cd matbaa && python3 -m http.server 5197
```

Hepsini tek sitede toplamak için / To build everything into one site:

```bash
./scripts/build-site.sh   # → _site/
```

## Yayın / Deploy

`main` dalına her push'ta [`.github/workflows/pages.yml`](.github/workflows/pages.yml) hepsini derleyip GitHub Pages'e koyar.
Repo ayarlarında **Settings → Pages → Source: GitHub Actions** seçili olmalı.

Every push to `main` builds all projects and publishes them to GitHub Pages
(set **Settings → Pages → Source** to **GitHub Actions**).

## Performans notları / Performance notes

- **Koli · Claude:** koli başına tek doku atlası + birleştirilmiş geometri; telefonda piksel oranı ≤ 1.5, FPS düşerse kendiliğinden azalır.
- **Koli · Neon:** malzeme dizili kutular tek atlasa toplandı → çizim çağrısı 1274'ten 165'e indi. Yükleme ekranı ilk karede görünür, shader'lar yükleme sırasında derlenir.
- **Plak:** Vite'a taşındı; şarkı akışla indirilir (ilerleme çubuğu gerçek), shader'lar önceden derlenir, telefonda gölge haritası 1024.
- **Matbaa:** sahne yalnızca bir şey değişince çizilir (boşta 0 çizim çağrısı); gölge haritası ve temas gölgesi yalnızca ürün değişince güncellenir. Gölge düzeltmesi varsayılan açık (`?eskigolge` eski hali gösterir). Dar ekranda sahne üstte, ayarlar altta.

## Lisans / License

Three.js ve cannon-es MIT lisanslıdır. / Three.js and cannon-es are MIT licensed.
