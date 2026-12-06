/* ─────────────────────────────────────────────────────────────
   İÇERİK DOSYASI (TR + EN)
   Sitedeki bütün metinler burada. Her bilgi kutusunda üstte Türkçe,
   kağıdı aşağı kaydırınca İngilizce (en) sürümü görünür.
   Bütün metinler güvenli düz metin olarak işlenir.
   ───────────────────────────────────────────────────────────── */

export const site = {
  // Sol üstte ve zemindeki büyük mimari tipografide görünür
  ad: 'Adın Soyadın',
  unvan: 'Tasarımcı ve yaratıcı geliştirici',
  sehir: 'İstanbul, TR',
  yil: '2026',

  // Alt sol köşedeki etkileşim ipucu (masaüstü ve dokunmatik için ayrı)
  ipucuMasaustu: 'Kutuya tıkla: vinç açsın · Sürükle: fırlat · Vinci tutup kutuya götür',
  ipucuDokunmatik: 'Dokun: vinç açsın · Sürükle: fırlat · Vinci çek',
};

export const kutular = [
  {
    id: 'hakkimda',
    etiket: 'HAKKIMDA',
    kod: 'PKG-01',
    agirlik: '1.4 KG',
    baslik: 'Three.js nasıl doğdu?',
    ozet: 'WebGL için yazıldığı sanılan kütüphane aslında bambaşka bir dünyadan geldi.',
    paragraflar: [
      'Ricardo Cabello (mrdoob) Three.js fikrini ilk kez 2010 yılında Flash ve ActionScript 3 dünyasında başlattı, ardından JavaScript tarafına taşıdı. İlk sürümlerde WebGL tarayıcılarda henüz yaygın olmadığı için 3B sahneler düz 2B HTML5 Canvas ve hatta SVG poligonlarıyla çiziliyordu.',
      'Kütüphanenin adı olan "three", ilk sürümlerdeki 3B uzay denemelerine ve basitliğine gönderme yapar. Bugün tarayıcı içi 3B ekosisteminin temel taşı haline geldi.',
    ],
    ogeler: [
      {
        ust: '2010',
        baslik: 'İlk sürümde WebGL şart değildi',
        aciklama: 'Software CanvasRenderer ve SVGRenderer sayesinde ekran kartı hızlandırması olmadan 3B küpler döndürülüyordu.',
      },
      {
        ust: 'Sürpriz',
        baslik: 'HTML öğelerini 3B uzaya koyabilen CSS3DRenderer',
        aciklama: 'Three.js sadece piksel çizmez; gerçek YouTube videolarını veya web sayfalarını 3B uzayda döndürebilir.',
      },
      {
        ust: 'Ölçek',
        baslik: 'Tek depoda binlerce katkıcı',
        aciklama: 'Başta birkaç yüz satırlık kişisel bir deney olarak başlayan proje, 100 binden fazla GitHub yıldızına ulaştı.',
        link: 'https://threejs.org',
      },
    ],
    en: {
      baslik: 'How Three.js was born',
      ozet: 'Often assumed to be built for WebGL from day one, the library actually started in a very different world.',
      paragraflar: [
        'Ricardo Cabello (mrdoob) began Three.js in 2010 inside the Flash and ActionScript 3 ecosystem before porting it to JavaScript. Because WebGL was barely supported in browsers at the time, early 3D scenes rendered onto plain 2D HTML5 Canvas and even raw SVG polygons.',
        'The name "three" nods to those minimal early 3D space experiments. Today it powers the vast majority of real-time 3D experiences on the open web.',
      ],
      ogeler: [
        {
          ust: '2010',
          baslik: 'WebGL was not required at first',
          aciklama: 'With CanvasRenderer and SVGRenderer, spinning 3D cubes ran in browsers without any GPU acceleration.',
        },
        {
          ust: 'Hidden gem',
          baslik: 'CSS3DRenderer puts real HTML in 3D space',
          aciklama: 'Three.js does not only draw pixels; it can tilt and orbit live DOM elements and iframes in perspective.',
        },
        {
          ust: 'Scale',
          baslik: 'Thousands of contributors in one repo',
          aciklama: 'What started as a few hundred lines of personal code grew past 100,000 stars on GitHub.',
          link: 'https://threejs.org',
        },
      ],
    },
  },
  {
    id: 'projeler',
    etiket: 'PROJELERİM',
    kod: 'PKG-02',
    agirlik: '2.8 KG',
    baslik: 'Sahne arkası hileleri',
    ozet: 'Gözümüzü kandırarak 60 fps sağlayan şaşırtıcı Three.js teknikleri.',
    paragraflar: [
      'Modern 3B web sitelerinin akıcı görünmesinin arkasında kaba donanım gücünden çok zekice grafik hileleri yatar.',
    ],
    ogeler: [
      {
        ust: '1 Draw Call',
        baslik: 'InstancedMesh ile 100.000 nesne',
        aciklama: 'Her nesneyi tek tek çizmek tarayıcıyı kilitler; InstancedMesh aynı geometriyi tek GPU çağrısıyla yüz binlerce kez çizer.',
      },
      {
        ust: 'Tek Üçgen',
        baslik: 'Ekran efektleri iki değil tek üçgenle çizilir',
        aciklama: 'Post-processing aşamalarında dikdörtgen yerine ekran dışına taşan tek bir dev üçgen kullanmak, köşegen çizgisindeki GPU kaybını önler.',
      },
      {
        ust: 'Sinema',
        baslik: 'ACESFilmic renk sıkıştırması',
        aciklama: 'Three.js ışığı lineer uzayda hesaplar; ACESFilmicToneMapping olmasaydı parlak ışıklar sinematik yumuşaklık yerine sert beyaza patlardı.',
      },
      {
        ust: 'Uzay',
        baslik: 'NASA araçlarında tarayıcı içi 3B',
        aciklama: 'Güneş sistemi ve uydu yörüngelerini tarayıcıda gerçek zamanlı gezdiren birçok bilimsel görselleştirme Three.js üzerine kuruludur.',
      },
    ],
    en: {
      baslik: 'Behind-the-scenes tricks',
      ozet: 'Clever rendering shortcuts that keep complex Three.js scenes running at 60 fps.',
      paragraflar: [
        'Smooth 3D websites rarely rely on brute-force hardware alone. Most of the magic comes from smart GPU geometry and color math.',
      ],
      ogeler: [
        {
          ust: '1 Draw Call',
          baslik: '100,000 objects with InstancedMesh',
          aciklama: 'Drawing meshes one by one stalls the browser, while InstancedMesh renders hundreds of thousands of copies in a single GPU call.',
        },
        {
          ust: 'One Triangle',
          baslik: 'Full-screen effects use one giant triangle, not two',
          aciklama: 'Post-processing passes draw a single oversized triangle covering the screen to avoid GPU quad-overdraw along a diagonal seam.',
        },
        {
          ust: 'Cinema',
          baslik: 'ACESFilmic tone mapping',
          aciklama: 'Lighting runs in linear space; without filmic tone mapping, bright highlights would clip harshly to flat white.',
        },
        {
          ust: 'Space',
          baslik: 'Real-time 3D inside NASA tools',
          aciklama: 'Several browser-based solar system and orbital visualizations rely on Three.js and WebGL.',
        },
      ],
    },
  },
  {
    id: 'iletisim',
    etiket: 'İLETİŞİM',
    kod: 'PKG-03',
    agirlik: '0.9 KG',
    baslik: 'Görünmez matematik',
    ozet: 'Şu an bu kutuları fırlatırken arka planda sessizce çalışan dört sır.',
    paragraflar: [
      'Bir kutuya tıkladığın ya da onu havaya fırlattığın anda Three.js her saniye altmış kez uzay geometrisi çözer.',
    ],
    ogeler: [
      {
        ust: 'Gölge',
        baslik: 'Gölge aslında ikinci bir gizli kameradır',
        aciklama: 'Bu sahnedeki yumuşak gölgeler, ışığın gözünden sahnenin derinlik haritasını çeken gizli bir shadow.camera sayesinde çizilir.',
      },
      {
        ust: '4 Boyut',
        baslik: 'Quaternion neden Euler açısından üstündür?',
        aciklama: 'Klasik X-Y-Z döndürmelerinde iki eksen çakışıp kilitlenebilir (Gimbal Lock). Quaternion 4 boyutlu dönüşle bu kilidi tamamen ortadan kaldırır.',
      },
      {
        ust: 'Işın',
        baslik: 'Raycaster: görünmez lazer dokunuşu',
        aciklama: 'Kutuya tıkladığında kameradan imlecine görünmez bir ışın atılır ve sahnedeki üçgenlerle ilk kesişen kutu milisaniyede bulunur.',
      },
      {
        ust: 'Derinlik',
        baslik: 'camera.near tuzağı ve Z-fighting',
        aciklama: 'Kameranın near değerini 0.001 yapmak derinlik hassasiyetini bozar ve yüzeyler titrer; 0.1 civarında tutmak görüntüyü cam gibi keskinleştirir.',
      },
    ],
    en: {
      baslik: 'Invisible math',
      ozet: 'Four quiet geometric tricks running sixty times a second while you toss these boxes.',
      paragraflar: [
        'Every tap, shadow, and mid-air tumble you see on this floor is solved continuously by linear algebra under the hood.',
      ],
      ogeler: [
        {
          ust: 'Shadows',
          baslik: 'Every shadow is actually a hidden second camera',
          aciklama: 'Directional lights render a secret depth map from the light point of view (shadow.camera) to know what sits in shade.',
        },
        {
          ust: '4D Math',
          baslik: 'Why Quaternions beat Euler angles',
          aciklama: 'Rotating with plain X-Y-Z angles can align two axes and cause Gimbal Lock. Four-dimensional Quaternions avoid that trap completely.',
        },
        {
          ust: 'Laser',
          baslik: 'Raycaster: an invisible click beam',
          aciklama: 'When you click a box, Three.js fires a virtual ray from the camera through your cursor and checks which triangle it hits first.',
        },
        {
          ust: 'Depth',
          baslik: 'The camera.near trap and Z-fighting',
          aciklama: 'Setting camera.near to 0.001 wastes depth-buffer precision and makes surfaces flicker; keeping it around 0.1 keeps edges razor sharp.',
        },
      ],
    },
  },
  {
    id: 'webgl',
    etiket: 'WEBGL & GPU',
    kod: 'PKG-04',
    agirlik: '1.9 KG',
    baslik: 'GPU neden bu kadar hızlı?',
    ozet: 'Ekran kartı tek bir büyük hesap yerine binlerce küçük pikseli aynı anda çözer.',
    paragraflar: [
      'Bir CPU birkaç güçlü çekirdekle karmaşık mantık yürütürken, GPU binlerce ufak çekirdekle milyonlarca pikselin rengini tek bir karede (16,6 ms içinde) paralel hesaplar.',
    ],
    ogeler: [
      {
        ust: 'Shader',
        baslik: 'Vertex ve Fragment ikilisi',
        aciklama: 'Önce Vertex Shader noktaların ekrandaki yerini bulur, ardından Fragment Shader her pikselin ışık ve gölge rengini boyar.',
      },
      {
        ust: 'Bellek',
        baslik: 'Dispose unutulursa VRAM şişer',
        aciklama: 'JavaScript çöp toplayıcısı GPU belleğini otomatik temizlemez; kullanılmayan doku ve geometrilerde .dispose() çağırmak şarttır.',
      },
      {
        ust: 'Doku',
        baslik: 'Anisotropic Filtering keskinliği',
        aciklama: 'Eğik açıyla bakılan karton yazılarının bulanıklaşmaması için dokulara anisotropy uygulanır.',
      },
    ],
    en: {
      baslik: 'Why GPUs are so fast',
      ozet: 'Instead of solving one hard step at a time, a GPU paints millions of pixels in parallel.',
      paragraflar: [
        'While a CPU excels at sequential logic across a handful of fast cores, a GPU runs thousands of tiny cores together to shade every pixel inside a 16.6 ms frame budget.',
      ],
      ogeler: [
        {
          ust: 'Shaders',
          baslik: 'The Vertex and Fragment duo',
          aciklama: 'The Vertex Shader places every corner in screen space, and the Fragment Shader computes lighting and color for every single pixel.',
        },
        {
          ust: 'Memory',
          baslik: 'Forgetting .dispose() leaks VRAM',
          aciklama: 'JavaScript garbage collection does not automatically free GPU buffers; unused textures and geometries must be disposed manually.',
        },
        {
          ust: 'Sharpness',
          baslik: 'Anisotropic filtering on steep angles',
          aciklama: 'Setting texture anisotropy keeps printed cardboard labels crisp even when viewed at shallow floor angles.',
        },
      ],
    },
  },
  {
    id: 'fizik',
    etiket: 'FİZİK & SES',
    kod: 'PKG-05',
    agirlik: '1.2 KG',
    baslik: 'Karton nasıl gerçek hissettirir?',
    ozet: 'Bu sahnedeki çarpışmalar ve karton sesleri tamamen matematikle üretiliyor.',
    paragraflar: [
      'Three.js kendi başına yerçekimi ya da çarpışma bilmez; bu yüzden arka planda cannon-es fizik motoru her kutunun ağırlığını, sürtünmesini ve çarpışma şiddetini hesaplar.',
    ],
    ogeler: [
      {
        ust: 'Verlet',
        baslik: 'Vinç kablosu 16 düğümlü fiziksel ip',
        aciklama: 'Spiral kablo sabit bir 3B model değil; her karede Verlet zinciriyle sarkıp gerilen dinamik bir geometri.',
      },
      {
        ust: 'Web Audio',
        baslik: 'Sıfır MP3 ile gerçek zamanlı karton sesi',
        aciklama: 'Çarpışma hızı yükseldikçe filtrelenmiş pembe gürültü ve alçak osilatör daha tok ve güçlü tınlar; küçük kutular daha tiz ses verir.',
      },
      {
        ust: 'Sürtünme',
        baslik: 'Karton-karton vs karton-beton',
        aciklama: 'Zemin ve kutu malzemeleri ayrı sürtünme katsayılarına sahip; bu yüzden fırlatılan kutu kayıp gerçekçi şekilde durur.',
      },
    ],
    en: {
      baslik: 'How cardboard feels real',
      ozet: 'Every bounce, cable sag, and hollow thud in this room is synthesized live from math.',
      paragraflar: [
        'Three.js has no built-in gravity or collisions. Behind the scenes, cannon-es solves rigid-body mass, friction, and impact impulses on every frame.',
      ],
      ogeler: [
        {
          ust: 'Verlet',
          baslik: 'A 16-node physical crane cable',
          aciklama: 'The coiled cord is not a static mesh; it is rebuilt live every frame around a Verlet rope chain that stretches and sways.',
        },
        {
          ust: 'Web Audio',
          baslik: 'Zero MP3s: procedural cardboard Foley',
          aciklama: 'Filtered pink noise and resonant low oscillators scale dynamically with collision velocity and box weight.',
        },
        {
          ust: 'Friction',
          baslik: 'Board-on-board vs. board-on-concrete',
          aciklama: 'Distinct contact materials control how far a tossed parcel slides before settling to a stop.',
        },
      ],
    },
  },
  {
    id: 'model',
    etiket: 'HANGİ MODEL?',
    kod: 'MINI-06',
    agirlik: '0.3 KG',
    baslik: 'Hangi model & yeni nesil 3B',
    ozet: 'Bu sürüm Gemini 4 Neon ile hazırlandı; içinde sıfır dış görsel dosyası var.',
    paragraflar: [
      'Gördüğün beton zemin, oluklu mukavva lifleri, barkodlar ve koli bantlarının hiçbiri JPEG ya da PNG dosyası değil. Hepsi tarayıcı açıldığı anda CanvasTexture ile piksel piksel üretiliyor.',
      'Ayrıca Three.js artık WebGL döneminin ötesine geçiyor: yeni WebGPURenderer ve TSL (Three.js Shading Language) sayesinde GLSL bilmeden doğrudan JavaScript ile GPU shader yazılabiliyor.',
    ],
    ogeler: [
      {
        ust: 'Model',
        baslik: 'Gemini 4 Neon',
        aciklama: 'Tasarım sistemi, içi boş 4 kapaklı kutular, vinç ve fizik akışı.',
      },
      {
        ust: 'Gelecek',
        baslik: 'WebGPU ve TSL dönemi',
        aciklama: 'Tarayıcıda compute shader çalıştırarak milyonlarca parçacığı CPU dokunmadan simüle etmeyi mümkün kılıyor.',
      },
      {
        ust: 'Bu Sahne',
        baslik: 'Three.js + cannon-es + Web Audio',
        aciklama: '12 fiziksel kutu, mekanik vinç ve anlık sentezlenen karton sesleri.',
      },
    ],
    en: {
      baslik: 'Which model & next-gen 3D',
      ozet: 'Built with Gemini 4 Neon using zero external image or audio assets.',
      paragraflar: [
        'Every concrete grain, corrugated kraft fiber, barcode, and strip of packing tape is painted procedurally onto HTML5 Canvas textures the moment the page loads.',
        'Three.js is also moving beyond WebGL: with WebGPURenderer and TSL (Three.js Shading Language), developers can author GPU shaders and compute simulations directly in JavaScript.',
      ],
      ogeler: [
        {
          ust: 'Model',
          baslik: 'Gemini 4 Neon',
          aciklama: 'Art direction, hollow 4-flap boxes, overhead crane, and physics flow.',
        },
        {
          ust: 'Next era',
          baslik: 'WebGPU and TSL shaders',
          aciklama: 'Browser compute shaders unlock millions of GPU-driven particles without touching the CPU.',
        },
        {
          ust: 'Stack',
          baslik: 'Three.js + cannon-es + Web Audio',
          aciklama: '12 physical parcels, articulated steel claw, and synthesized studio Foley.',
        },
      ],
    },
  },
];

/* Dolgu (dekoratif fizik) kutuları:
   İçlerinde bilgi kartı yok; düşüp yığın oluştururlar, fırlatılabilirler
   ve tıklanınca eğlenceli şekilde zıplayıp çevredeki kutuları iterler. */
export const dolguKutular = [
  { id: 'dolgu-shader', etiket: 'SHADER', kod: 'REF-A1', agirlik: '1.6 KG', dolgu: true },
  { id: 'dolgu-mesh', etiket: 'MESH', kod: 'REF-A2', agirlik: '1.1 KG', dolgu: true },
  { id: 'dolgu-kamera', etiket: 'KAMERA', kod: 'REF-B1', agirlik: '1.3 KG', dolgu: true },
  { id: 'dolgu-piksel', etiket: 'PİKSEL', kod: 'REF-B2', agirlik: '0.7 KG', dolgu: true },
  { id: 'dolgu-vektor', etiket: 'VEKTÖR', kod: 'REF-C1', agirlik: '0.9 KG', dolgu: true },
  { id: 'dolgu-isik', etiket: 'IŞIK', kod: 'REF-C2', agirlik: '0.8 KG', dolgu: true },
];
