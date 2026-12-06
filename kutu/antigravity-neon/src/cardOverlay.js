/* ─────────────────────────────────────────────────────────────
   KUTUDAN ÇIKAN ÇİFT DİLLİ (TR + EN) EDİTORYAL KART ARAYÜZÜ
   Üstte Türkçe, kağıdı aşağı kaydırınca İngilizce sürüm görünür.
   Tüm metinler güvenli textContent ile yazılır.
   ───────────────────────────────────────────────────────────── */

export class CardOverlay {
  constructor({ onRequestClose } = {}) {
    this.onRequestClose = onRequestClose || (() => {});

    this.backdrop = document.getElementById('card-backdrop');
    this.sheet = document.getElementById('card-sheet');
    this.scrollEl = document.getElementById('card-scroll');
    this.codeEl = document.getElementById('card-code');
    this.weightEl = document.getElementById('card-weight');

    this.titleEl = document.getElementById('card-title');
    this.summaryEl = document.getElementById('card-summary');
    this.bodyEl = document.getElementById('card-body');
    this.itemsEl = document.getElementById('card-items');

    this.enSectionEl = document.getElementById('card-en-section');
    this.enTitleEl = document.getElementById('card-en-title');
    this.enSummaryEl = document.getElementById('card-en-summary');
    this.enBodyEl = document.getElementById('card-en-body');
    this.enItemsEl = document.getElementById('card-en-items');

    this.langJumpBtn = document.getElementById('card-lang-jump');
    this.closeBtn = document.getElementById('card-close');

    this.visible = false;
    this.lastFocus = null;
    this.touchStartY = null;

    this._bindEvents();
  }

  _bindEvents() {
    this.backdrop.addEventListener('pointerdown', (e) => {
      if (e.target === this.backdrop && this.visible) {
        e.preventDefault();
        this.onRequestClose();
      }
    });

    this.closeBtn.addEventListener('click', () => {
      if (this.visible) this.onRequestClose();
    });

    if (this.langJumpBtn) {
      this.langJumpBtn.addEventListener('click', () => {
        if (!this.enSectionEl || this.enSectionEl.hidden) return;
        const nearEn = this.scrollEl.scrollTop > this.enSectionEl.offsetTop - 90;
        if (nearEn) {
          this.scrollEl.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          this.enSectionEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    }

    this.scrollEl.addEventListener(
      'scroll',
      () => {
        if (!this.langJumpBtn || !this.enSectionEl || this.enSectionEl.hidden) return;
        const nearEn = this.scrollEl.scrollTop > this.enSectionEl.offsetTop - 90;
        this.langJumpBtn.textContent = nearEn ? 'TR ↑' : 'EN ↓';
      },
      { passive: true }
    );

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.visible) {
        e.preventDefault();
        this.onRequestClose();
      }
    });

    this.sheet.addEventListener(
      'touchstart',
      (e) => {
        if (!this.visible || this.scrollEl.scrollTop > 2) {
          this.touchStartY = null;
          return;
        }
        this.touchStartY = e.touches[0]?.clientY ?? null;
      },
      { passive: true }
    );

    this.sheet.addEventListener(
      'touchend',
      (e) => {
        if (this.touchStartY === null || !this.visible) return;
        const endY = e.changedTouches[0]?.clientY ?? this.touchStartY;
        const delta = endY - this.touchStartY;
        this.touchStartY = null;
        if (delta > 78 && this.scrollEl.scrollTop <= 2) {
          this.onRequestClose();
        }
      },
      { passive: true }
    );
  }

  _fillSection(data, { titleEl, summaryEl, bodyEl, itemsEl }) {
    titleEl.textContent = data.baslik || data.etiket || '';
    summaryEl.textContent = data.ozet || '';
    summaryEl.hidden = !data.ozet;

    bodyEl.replaceChildren();
    const paragraphs = Array.isArray(data.paragraflar) ? data.paragraflar : [];
    for (const text of paragraphs) {
      if (!text) continue;
      const p = document.createElement('p');
      p.textContent = text;
      bodyEl.appendChild(p);
    }
    bodyEl.hidden = bodyEl.childElementCount === 0;

    itemsEl.replaceChildren();
    const items = Array.isArray(data.ogeler) ? data.ogeler : [];
    for (const item of items) {
      const li = document.createElement('li');
      li.className = 'card-item';

      const safeLink = this._sanitizeUrl(item.link);
      const container = document.createElement(safeLink ? 'a' : 'div');
      container.className = safeLink ? 'card-item-row card-item-link' : 'card-item-row';

      if (safeLink) {
        container.href = safeLink;
        if (!safeLink.startsWith('mailto:') && !safeLink.startsWith('tel:')) {
          container.target = '_blank';
          container.rel = 'noopener noreferrer';
        }
      }

      const metaCol = document.createElement('div');
      metaCol.className = 'card-item-meta';
      metaCol.textContent = item.ust || '';

      const mainCol = document.createElement('div');
      mainCol.className = 'card-item-main';

      if (item.baslik) {
        const heading = document.createElement('h3');
        heading.className = 'card-item-title';
        heading.textContent = item.baslik;
        mainCol.appendChild(heading);
      }

      if (item.aciklama) {
        const desc = document.createElement('p');
        desc.className = 'card-item-desc';
        desc.textContent = item.aciklama;
        mainCol.appendChild(desc);
      }

      container.appendChild(metaCol);
      container.appendChild(mainCol);

      if (safeLink) {
        const arrow = document.createElement('span');
        arrow.className = 'card-item-arrow';
        arrow.setAttribute('aria-hidden', 'true');
        arrow.textContent = '↗';
        container.appendChild(arrow);
      }

      li.appendChild(container);
      itemsEl.appendChild(li);
    }
    itemsEl.hidden = itemsEl.childElementCount === 0;
  }

  _populate(boxData) {
    this.codeEl.textContent = boxData.kod || 'PKG';
    this.weightEl.textContent = boxData.agirlik || '';

    this._fillSection(boxData, {
      titleEl: this.titleEl,
      summaryEl: this.summaryEl,
      bodyEl: this.bodyEl,
      itemsEl: this.itemsEl,
    });

    if (boxData.en && this.enSectionEl) {
      this.enSectionEl.hidden = false;
      this._fillSection(boxData.en, {
        titleEl: this.enTitleEl,
        summaryEl: this.enSummaryEl,
        bodyEl: this.enBodyEl,
        itemsEl: this.enItemsEl,
      });
      if (this.langJumpBtn) {
        this.langJumpBtn.hidden = false;
        this.langJumpBtn.textContent = 'EN ↓';
      }
    } else if (this.enSectionEl) {
      this.enSectionEl.hidden = true;
      if (this.langJumpBtn) this.langJumpBtn.hidden = true;
    }

    this.scrollEl.scrollTop = 0;
  }

  _sanitizeUrl(raw) {
    if (!raw || typeof raw !== 'string') return '';
    const trimmed = raw.trim();
    if (!trimmed) return '';
    if (
      trimmed.startsWith('https://') ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('mailto:') ||
      trimmed.startsWith('tel:')
    ) {
      return trimmed;
    }
    return '';
  }

  show(boxData) {
    this._populate(boxData);
    this.lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.visible = true;
    this.backdrop.setAttribute('aria-hidden', 'false');
    this.backdrop.classList.add('is-open');

    requestAnimationFrame(() => {
      this.sheet.focus({ preventScroll: true });
    });
  }

  hide() {
    if (!this.visible) return;
    this.visible = false;
    this.backdrop.classList.remove('is-open');
    this.backdrop.setAttribute('aria-hidden', 'true');

    if (this.lastFocus && document.contains(this.lastFocus)) {
      this.lastFocus.focus({ preventScroll: true });
    }
  }
}
