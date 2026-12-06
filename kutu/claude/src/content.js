/* ─────────────────────────────────────────────────────────────
   İÇERİK DOSYASI · CONTENT FILE
   Sitedeki bütün metinler burada. Kodun geri kalanına dokunmadan
   bu dosyayı doldurman yeterli. Hepsi düz metin olarak basılır
   (HTML yazarsan etiket olarak görünür, çalışmaz — güvenli olsun diye).

   Çift dilli alanlar { tr, en } biçiminde. Sadece düz metin yazarsan
   (ör. baslik: 'Hakkımda') o metin tek dilde gösterilir.

   Metin içinde kullanılabilen canlı değerler:
     {r}     → çalışan Three.js sürümü (ör. 174)
     {calls} → kart açıldığı anda sahnenin çizim çağrısı sayısı
     {kutu}  → sahnedeki kutu sayısı
   ───────────────────────────────────────────────────────────── */

export const site = {
  // Sol üstte ve yerdeki büyük yazıda görünür
  ad: 'Adın Soyadın',
  unvan: { tr: 'Unvanın / ne iş yaptığın', en: 'Your title / what you do' },
  sehir: 'İstanbul',
  yil: '2026',
  // Sağ üstteki saat bu saat dilimine göre gösterilir
  saatDilimi: 'Europe/Istanbul',
  // Alt köşedeki kısa ipucu (masaüstü ve dokunmatik için ayrı)
  ipucuMasaustu: {
    tr: 'Tıkla: vinç getirsin · sürükle, fırlat · vinci tut, kutuya bırak',
    en: 'Click: the crane fetches it · drag & throw · drop the claw on a box',
  },
  ipucuDokunmatik: {
    tr: 'Dokun: vinç getirsin · sürükle, fırlat',
    en: 'Tap: the crane fetches it · drag & throw',
  },
};

/* Her kutu = bir bölüm.
   tur        → 'portfolyo' (senin bölümlerin) ya da 'bilgi' (Three.js bilgi kolisi)
   etiket     → kutunun üstüne kalemle yazılan kısa ad (büyük harf önerilir)
   etiketEn   → etiketin altındaki küçük İngilizce satır
   baslik     → açılan kartın başlığı           { tr, en }
   ozet       → başlığın altındaki giriş         { tr, en }
   paragraflar→ paragraflar                      [{ tr, en }, …]
   ogeler     → liste satırları. İstemiyorsan boş bırak: []
                { ust, baslik, aciklama, link } — hepsi isteğe bağlı, metinler { tr, en } olabilir
*/
export const kutular = [
  /* ───────────── PORTFOLYO ───────────── */
  {
    id: 'hakkimda',
    tur: 'portfolyo',
    etiket: 'HAKKIMDA',
    etiketEn: 'ABOUT ME',
    baslik: { tr: 'Hakkımda', en: 'About me' },
    ozet: { tr: 'Kendini bir cümleyle anlattığın yer.', en: 'Where you describe yourself in one sentence.' },
    paragraflar: [
      {
        tr: 'Buraya kendinden bahseden bir paragraf gelecek. Ne yaptığın, nasıl çalıştığın, seni neyin heyecanlandırdığı.',
        en: 'A paragraph about you goes here. What you do, how you work, what excites you.',
      },
      {
        tr: 'İkinci paragraf: geçmişin, deneyimin ya da şu an üzerinde çalıştığın şeyler.',
        en: 'Second paragraph: your background, experience or what you are working on right now.',
      },
    ],
    ogeler: [
      { ust: { tr: 'Şu an', en: 'Now' }, baslik: 'Rol / şirket adı', aciklama: { tr: 'Kısa bir açıklama.', en: 'A short description.' } },
      { ust: { tr: 'Önce', en: 'Before' }, baslik: 'Önceki rol / okul', aciklama: { tr: 'Kısa bir açıklama.', en: 'A short description.' } },
    ],
  },
  {
    id: 'projeler',
    tur: 'portfolyo',
    etiket: 'PROJELERİM',
    etiketEn: 'PROJECTS',
    baslik: { tr: 'Projelerim', en: 'Projects' },
    ozet: { tr: 'Seçilmiş işler. Her satır bir proje.', en: 'Selected work. One project per row.' },
    paragraflar: [],
    ogeler: [
      { ust: '2026', baslik: 'Proje adı bir', aciklama: { tr: 'Projenin bir cümlelik açıklaması.', en: 'One-line project description.' }, link: 'https://example.com' },
      { ust: '2025', baslik: 'Proje adı iki', aciklama: { tr: 'Projenin bir cümlelik açıklaması.', en: 'One-line project description.' }, link: 'https://example.com' },
      { ust: '2025', baslik: 'Proje adı üç', aciklama: { tr: 'Projenin bir cümlelik açıklaması.', en: 'One-line project description.' }, link: 'https://example.com' },
      { ust: '2024', baslik: 'Proje adı dört', aciklama: { tr: 'Projenin bir cümlelik açıklaması.', en: 'One-line project description.' }, link: '' },
    ],
  },
  {
    id: 'iletisim',
    tur: 'portfolyo',
    etiket: 'İLETİŞİM',
    etiketEn: 'CONTACT',
    baslik: { tr: 'İletişim', en: 'Contact' },
    ozet: { tr: 'Bir kutu da sen gönder.', en: 'Send a box back.' },
    paragraflar: [
      {
        tr: 'Birlikte çalışmak ya da sadece merhaba demek için aşağıdaki yollardan ulaşabilirsin.',
        en: 'To work together or just to say hello, reach out through any of these.',
      },
    ],
    ogeler: [
      { ust: { tr: 'E-posta', en: 'Email' }, baslik: 'ornek@alanadi.com', link: 'mailto:ornek@alanadi.com' },
      { ust: 'Instagram', baslik: '@kullaniciadi', link: 'https://instagram.com/' },
      { ust: 'LinkedIn', baslik: '/in/kullaniciadi', link: 'https://linkedin.com/' },
    ],
  },
  {
    id: 'model',
    tur: 'portfolyo',
    etiket: 'HANGİ MODEL?',
    etiketEn: 'WHICH MODEL?',
    baslik: { tr: 'Hangi model?', en: 'Which model?' },
    ozet: { tr: 'Bu sayfayı yapan yapay zekâ modeli.', en: 'The AI model that built this page.' },
    paragraflar: [{ tr: 'Model adı buraya. Kısa bir not da ekleyebilirsin.', en: 'Model name here. You can add a short note too.' }],
    ogeler: [],
  },

  /* ───────────── THREE.JS BİLGİ KOLİLERİ ───────────── */
  {
    id: 'nedir',
    tur: 'bilgi',
    etiket: 'THREE.JS?',
    etiketEn: 'WHAT IS IT',
    baslik: { tr: 'Three.js nedir?', en: 'What is Three.js?' },
    ozet: {
      tr: 'Tarayıcıda 3B çizmenin en popüler yolu. Bu sahne de onunla çiziliyor.',
      en: 'The most popular way to draw 3D in a browser. This very scene runs on it.',
    },
    paragraflar: [
      {
        tr: 'WebGL ham hâliyle bir üçgen çizmek için bile onlarca satır ister. Three.js bunu sahne, kamera, ışık ve malzeme gibi tanıdık kavramlara çevirir.',
        en: 'Raw WebGL needs dozens of lines just to draw a triangle. Three.js turns that into familiar ideas: scene, camera, light and material.',
      },
      {
        tr: 'Ricardo Cabello (mrdoob) başlattı. İlk denemeler Flash / ActionScript dönemindeydi; proje 2010\'da GitHub\'a JavaScript olarak geldi.',
        en: 'Started by Ricardo Cabello (mrdoob). Early experiments date back to the Flash / ActionScript era; it landed on GitHub as JavaScript in 2010.',
      },
    ],
    ogeler: [
      { ust: { tr: 'Lisans', en: 'License' }, baslik: 'MIT', aciklama: { tr: 'Ticari projede bile ücretsiz.', en: 'Free, even for commercial work.' } },
      { ust: { tr: 'Bu sayfa', en: 'This page' }, baslik: 'r{r}', aciklama: { tr: 'Şu an çalışan sürüm.', en: 'The revision running right now.' } },
      { ust: { tr: 'Kaynak', en: 'Source' }, baslik: 'github.com/mrdoob/three.js', link: 'https://github.com/mrdoob/three.js' },
    ],
  },
  {
    id: 'surum',
    tur: 'bilgi',
    etiket: '1.0 YOK',
    etiketEn: 'NO 1.0',
    baslik: { tr: 'Hâlâ 1.0 yok', en: 'Still no 1.0' },
    ozet: {
      tr: 'Three.js 15 yılı aşkın süredir “sıfır virgül” sürümde.',
      en: 'Three.js has been “zero point something” for over 15 years.',
    },
    paragraflar: [
      {
        tr: 'Sürümler “r” yani revizyon numarasıyla sayılır. Bu sayfa r{r} kullanıyor; npm\'de adı 0.{r}.0.',
        en: 'Releases are counted as “r” revisions. This page runs r{r}; on npm it is 0.{r}.0.',
      },
      {
        tr: 'Yaklaşık her ay yeni bir revizyon çıkar ve API değişebilir. Bu yüzden projelerde sürümü sabitlemek iyi bir alışkanlıktır.',
        en: 'A new revision ships roughly every month and the API may change, so pinning the version in your project is a good habit.',
      },
    ],
    ogeler: [
      { ust: 'npm', baslik: 'three@0.{r}.0', aciklama: { tr: 'Burada kullanılan paket.', en: 'The package used here.' } },
    ],
  },
  {
    id: 'eksen',
    tur: 'bilgi',
    etiket: 'Y YUKARI',
    etiketEn: 'Y IS UP',
    baslik: { tr: 'Y yukarıyı gösterir', en: 'Y points up' },
    ozet: {
      tr: 'Sağ el koordinat sistemi: X sağa, Y yukarı, Z sana doğru.',
      en: 'Right-handed coordinates: X right, Y up, Z towards you.',
    },
    paragraflar: [
      {
        tr: 'Kamera varsayılan olarak −Z yönüne bakar. Blender ise Z\'yi yukarı kabul eder; dışa aktarıcılar bu yüzden modeli sessizce döndürür.',
        en: 'The camera looks down −Z by default. Blender treats Z as up, which is why exporters quietly rotate your model.',
      },
      {
        tr: 'Birimlerin anlamı yok ama gelenek 1 birim = 1 metre. Bu sahnedeki en büyük koli yaklaşık 2,6 birim, yerçekimi −21 m/s².',
        en: 'Units are arbitrary, but the convention is 1 unit = 1 metre. The biggest box here is about 2.6 units; gravity is −21 m/s².',
      },
    ],
    ogeler: [],
  },
  {
    id: 'cizim',
    tur: 'bilgi',
    etiket: 'TEK ÇAĞRI',
    etiketEn: 'DRAW CALLS',
    baslik: { tr: 'Tek çağrı, bin kutu', en: 'One call, a thousand boxes' },
    ozet: {
      tr: 'Ekran kartını yoran çoğu zaman üçgen sayısı değil, çizim çağrısı sayısıdır.',
      en: 'What tires the GPU is usually not triangle count but the number of draw calls.',
    },
    paragraflar: [
      {
        tr: 'Her mesh + malzeme en az bir çizim çağrısıdır. InstancedMesh ile binlerce aynı nesne tek çağrıda çizilir; kameranın dışında kalanlar ise hiç çizilmez (frustum culling).',
        en: 'Each mesh + material is at least one draw call. With InstancedMesh, thousands of copies render in one call; anything outside the camera is skipped (frustum culling).',
      },
      {
        tr: 'Bu sahnenin ilk hâlinde her koli 54 çağrıydı. Bütün yüzleri tek bir doku atlasına toplayınca 5\'e indi.',
        en: 'In this scene\'s first version each box cost 54 calls. Packing every face into one texture atlas brought it down to 5.',
      },
    ],
    ogeler: [
      { ust: { tr: 'Şu an', en: 'Right now' }, baslik: { tr: '{calls} çizim çağrısı', en: '{calls} draw calls' }, aciklama: { tr: 'Bu kart açılırken ölçüldü.', en: 'Measured as this card opened.' } },
    ],
  },
  {
    id: 'golge',
    tur: 'bilgi',
    etiket: 'GÖLGE',
    etiketEn: 'SHADOWS',
    baslik: { tr: 'Gölgenin bedeli', en: 'The price of a shadow' },
    ozet: {
      tr: 'Gerçek zamanlı gölge, sahneyi ışığın gözünden bir kez daha çizmek demektir.',
      en: 'A real-time shadow means drawing the scene once more, from the light\'s point of view.',
    },
    paragraflar: [
      {
        tr: 'Her gölge düşüren ışık bir “shadow map” üretir. PointLight her yöne baktığı için sahneyi 6 kez çizer.',
        en: 'Every shadow-casting light renders a shadow map. A PointLight looks in every direction, so it draws the scene 6 times.',
      },
      {
        tr: 'Burada tek bir güneş ışığı gölge atıyor; kolilerin altındaki yumuşak koyuluk ise sahte: bulanık bir daire dokusu. Ucuz ve çok inandırıcı.',
        en: 'Here a single sun light casts shadows; the soft darkness under each box is a fake: a blurred disc texture. Cheap and very convincing.',
      },
    ],
    ogeler: [],
  },
  {
    id: 'webgpu',
    tur: 'bilgi',
    etiket: 'WEBGPU',
    etiketEn: '+ TSL',
    baslik: { tr: 'WebGPU ve TSL', en: 'WebGPU and TSL' },
    ozet: {
      tr: 'Three.js artık WebGPU ile de çizebiliyor.',
      en: 'Three.js can now draw with WebGPU too.',
    },
    paragraflar: [
      {
        tr: 'WebGPURenderer, tarayıcı WebGPU desteklemiyorsa kendiliğinden WebGL 2\'ye düşer. Aynı kod iki dünyada da çalışır.',
        en: 'WebGPURenderer falls back to WebGL 2 on its own when the browser lacks WebGPU. The same code runs in both worlds.',
      },
      {
        tr: 'TSL (Three Shading Language) ile shader\'lar JavaScript fonksiyonlarıyla yazılır; Three.js bunları WGSL ya da GLSL\'e çevirir.',
        en: 'With TSL (Three Shading Language) shaders are written as JavaScript functions; Three.js compiles them to WGSL or GLSL.',
      },
    ],
    ogeler: [
      { ust: { tr: 'Bu sayfa', en: 'This page' }, baslik: 'WebGLRenderer', aciklama: { tr: 'En geniş cihaz desteği için.', en: 'For the widest device support.' } },
    ],
  },
  {
    id: 'fizik',
    tur: 'bilgi',
    etiket: 'FİZİK YOK!',
    etiketEn: 'NO PHYSICS',
    baslik: { tr: 'Three.js fizik bilmez', en: 'Three.js knows no physics' },
    ozet: {
      tr: 'Düşen, çarpışan, sallanan her şey ayrı bir motorla hesaplanıyor.',
      en: 'Everything that falls, collides or swings is computed by a separate engine.',
    },
    paragraflar: [
      {
        tr: 'Three.js sadece çizer. Bu sahnede cannon-es saniyede 60 kez her kolinin konumunu hesaplıyor; Three.js o konumu kopyalayıp ekrana basıyor.',
        en: 'Three.js only draws. Here cannon-es computes every box\'s position 60 times a second; Three.js copies it and puts it on screen.',
      },
      {
        tr: 'Vinç halatı ise başka bir hile: 22 noktalı bir Verlet simülasyonu, her karede yeniden bükülen bir tüp geometrisi.',
        en: 'The crane rope is another trick: a 22-point Verlet simulation, rebuilt as a bent tube geometry every frame.',
      },
    ],
    ogeler: [
      { ust: 'JS', baslik: 'cannon-es', aciklama: { tr: 'Burada kullanılan.', en: 'Used here.' }, link: 'https://github.com/pmndrs/cannon-es' },
      { ust: 'Rust → WASM', baslik: 'Rapier', aciklama: { tr: 'Hızlı ve deterministik.', en: 'Fast and deterministic.' }, link: 'https://rapier.rs' },
      { ust: 'C++ → WASM', baslik: 'Ammo.js', aciklama: { tr: 'Bullet motorunun web hâli.', en: 'The Bullet engine, ported to the web.' } },
    ],
  },
  {
    id: 'dosyasiz',
    tur: 'bilgi',
    etiket: 'SIFIR DOSYA',
    etiketEn: 'ZERO FILES',
    baslik: { tr: 'Dosyasız sahne', en: 'A scene without files' },
    ozet: {
      tr: 'Bu sayfada tek bir görsel ya da ses dosyası yok.',
      en: 'There is not a single image or audio file on this page.',
    },
    paragraflar: [
      {
        tr: 'Karton lifleri, koli bantları, etiketler ve yerdeki yazı açılışta Canvas 2D ile çiziliyor. {kutu} kolinin her biri tek bir doku atlasında.',
        en: 'Cardboard fibres, packing tape, labels and the floor type are drawn with Canvas 2D at startup. Each of the {kutu} boxes lives in a single texture atlas.',
      },
      {
        tr: 'Karton tokları, bant yırtılması ve vinç motoru Web Audio ile o anda sentezleniyor. Kulaklıkla dene.',
        en: 'Cardboard thuds, tape rips and the crane motor are synthesized on the fly with Web Audio. Try it with headphones.',
      },
    ],
    ogeler: [],
  },
];
