/* Kutudan çıkan "içerik beyanı" kartı (DOM). 3B karttan devralır:
   önce 3B kartın ekrandaki yerinde belirir, sonra merkeze büyür (FLIP). */

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

function barcodeStyle(seed) {
  let s = seed;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const stops = [];
  let x = 0;
  while (x < 100) {
    const w = 0.6 + r() * 2.4;
    const dark = r() > 0.4;
    stops.push(`${dark ? '#1b1813' : 'transparent'} ${x.toFixed(2)}% ${(x + w).toFixed(2)}%`);
    x += w;
  }
  return `linear-gradient(90deg, ${stops.join(',')})`;
}

/* { tr, en } ya da düz metin → { tr, en } */
export const L = (v) => (v == null ? { tr: '', en: '' } : typeof v === 'string' ? { tr: v, en: '' } : { tr: v.tr || '', en: v.en || '' });

export class Card {
  constructor({ root, site, total, onRequestClose, sfx, fill = (s) => s }) {
    this.root = root;
    this.site = site;
    this.total = total;
    this.sfx = sfx;
    this.fill = fill;
    this.onRequestClose = onRequestClose;
    this.isOpen = false;

    this.backdrop = el('div', 'backdrop');
    this.wrap = el('div', 'slip-wrap');
    this.slip = el('article', 'slip');
    this.slip.setAttribute('role', 'dialog');
    this.slip.setAttribute('aria-modal', 'true');
    this.slip.tabIndex = -1;
    this.wrap.append(this.slip);
    root.append(this.backdrop, this.wrap);

    // kartın dışına tıklayınca kapan
    this.wrap.addEventListener('pointerdown', (e) => {
      if (!this.isOpen) return;
      if (!this.slip.contains(e.target)) {
        e.preventDefault();
        this.onRequestClose();
      }
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isOpen) this.onRequestClose();
    });
  }

  /* iki dilli metin: TR ana satır, EN altında ikincil */
  pair(tag, cls, v) {
    const t = L(v);
    const f = this.fill;
    const n = el(tag, cls);
    n.append(el('span', 'tr', f(t.tr)));
    if (t.en) {
      const e = el('span', 'en', f(t.en));
      e.lang = 'en';
      n.append(e);
    }
    return n;
  }

  build(section, index, accent) {
    const s = this.slip;
    const f = this.fill;
    s.innerHTML = '';
    s.style.setProperty('--accent', accent);
    const title = L(section.baslik);
    s.setAttribute('aria-label', title.tr);
    const no = String(index + 1).padStart(2, '0');
    const total = String(this.total).padStart(2, '0');
    const fact = section.tur === 'bilgi';
    s.classList.toggle('is-fact', fact);

    const scroll = el('div', 'slip-scroll');

    const meta = el('header', 'slip-meta r');
    meta.append(
      el('span', '', `KOLİ ${no} / ${total}`),
      el('span', 'accent', fact ? 'THREE.JS · BİLGİ / FACT' : 'İÇERİK BEYANI / CONTENTS'),
    );
    scroll.append(meta);

    const h = el('h2', 'slip-title r');
    // harf harf gelsin; kelimeler bölünmesin
    let i = 0;
    f(title.tr).split(' ').forEach((word, wi) => {
      if (wi) h.append(' ');
      const w = el('span', 'w');
      for (const ch of word) {
        const sp = el('span', 'ch', ch);
        sp.style.setProperty('--i', i++);
        w.append(sp);
      }
      h.append(w);
    });
    scroll.append(h);
    if (title.en) {
      const sub = el('p', 'slip-title-en r', f(title.en));
      sub.lang = 'en';
      scroll.append(sub);
    }

    if (section.ozet) scroll.append(this.pair('p', 'slip-lede r', section.ozet));

    const body = el('div', 'slip-body');
    for (const p of section.paragraflar || []) body.append(this.pair('p', 'r', p));
    if (body.childElementCount) scroll.append(body);

    if (section.ogeler && section.ogeler.length) {
      const list = el('ol', 'slip-list');
      section.ogeler.forEach((it, i) => {
        const li = el('li', 'r');
        const inner = it.link ? el('a', 'row') : el('div', 'row');
        if (it.link) {
          inner.href = it.link;
          if (!it.link.startsWith('mailto:')) {
            inner.target = '_blank';
            inner.rel = 'noopener noreferrer';
          }
        }
        inner.append(el('span', 'n', String(i + 1).padStart(2, '0')));
        const txt = el('div', 'txt');
        if (it.ust) {
          const u = L(it.ust);
          const sm = el('small', '', f(u.tr));
          if (!u.en) sm.lang = 'en'; // tek dilli üst yazılar marka/yıl: büyük harfte "İ" olmasın
          if (u.en && u.en !== u.tr) {
            const e = el('span', 'en', ` · ${f(u.en)}`);
            e.lang = 'en';
            sm.append(e);
          }
          txt.append(sm);
        }
        if (it.baslik) {
          const b = L(it.baslik);
          const st = el('strong', '', f(b.tr));
          txt.append(st);
          if (b.en && b.en !== b.tr) {
            const e = el('em', 'en', f(b.en));
            e.lang = 'en';
            txt.append(e);
          }
        }
        if (it.aciklama) txt.append(this.pair('p', '', it.aciklama));
        inner.append(txt);
        if (it.link) inner.append(el('span', 'arrow', '↗'));
        li.append(inner);
        list.append(li);
      });
      scroll.append(list);
    }

    const foot = el('footer', 'slip-foot r');
    const bc = el('div', 'barcode');
    bc.style.backgroundImage = barcodeStyle(index * 131 + 7);
    const code = el('span', 'code', `${(this.site.ad || '').toLocaleUpperCase('tr')} · ${no}-${(section.id || '').toUpperCase()}`);
    const left = el('div', 'foot-left');
    left.append(bc, code);
    const close = el('button', 'slip-close');
    close.type = 'button';
    close.append(el('span', '', 'Kapat'), el('span', 'en', 'Close'));
    close.setAttribute('aria-label', 'Kartı kapat / Close card');
    close.addEventListener('click', () => this.onRequestClose());
    foot.append(left, close);
    scroll.append(foot);

    const paper = el('div', 'slip-paper');
    paper.append(scroll, el('div', 'stamp', fact ? 'OKUNDU' : 'AÇILDI'));
    s.append(paper);

    // açılış sırasında gelen öğeler için gecikme
    s.querySelectorAll('.r').forEach((n, i) => n.style.setProperty('--d', `${0.12 + i * 0.045}s`));
    scroll.scrollTop = 0;
  }

  /* from = 3B kartın ekran dikdörtgeni */
  async open(section, index, accent, from) {
    this.build(section, index, accent);
    this.root.classList.add('card-open');
    this.wrap.classList.add('show');
    this.backdrop.classList.add('show');
    this.slip.classList.remove('settled');
    this.isOpen = true;

    const to = this.slip.getBoundingClientRect();
    const t = this._fromTransform(from, to);
    const anim = this.slip.animate(
      [
        { transform: t, opacity: 0.0, borderRadius: '2px' },
        { transform: t, opacity: 1, offset: 0.08 },
        { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1 },
      ],
      { duration: 820, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'both' },
    );
    this.sfx?.slide();
    await anim.finished.catch(() => {});
    anim.cancel();
    this.slip.classList.add('settled');
    this.slip.focus({ preventScroll: true });
  }

  async close(to) {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.slip.classList.remove('settled');
    this.backdrop.classList.remove('show');
    const from = this.slip.getBoundingClientRect();
    const t = this._fromTransform(to, from);
    const anim = this.slip.animate(
      [
        { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1 },
        { transform: t, opacity: 1, offset: 0.9 },
        { transform: t, opacity: 0 },
      ],
      { duration: 560, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'both' },
    );
    await anim.finished.catch(() => {});
    this.wrap.classList.remove('show');
    this.root.classList.remove('card-open');
    anim.cancel();
  }

  _fromTransform(from, to) {
    if (!from) return 'translate(0, 40px) scale(0.9)';
    const sx = from.width / to.width;
    const sy = from.height / to.height;
    const s = Math.max(0.05, Math.min(sx, sy));
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    return `translate(${dx}px, ${dy}px) scale(${s}) rotate(-3deg)`;
  }
}
