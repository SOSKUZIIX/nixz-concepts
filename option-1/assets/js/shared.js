/* Nixz — behaviour shared by all options: top banner, WhatsApp channel pop-up and WhatsApp ordering. */
(() => {
  'use strict';

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const N = window.NIXZ || { products: [], site: {} };
  const SITE = N.site || {};
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const money = (n) => 'R' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  /* ------------------------------------------------------------ Top banner */
  $$('[data-sx-banner]').forEach((bar) => {
    const msgs = $$('.sx-banner__msg', bar);
    if (msgs.length < 2 || reduce) return; // with reduced motion the first message stays put
    let at = 0;
    let hold = false;
    ['mouseenter', 'focusin'].forEach((ev) => bar.addEventListener(ev, () => (hold = true)));
    ['mouseleave', 'focusout'].forEach((ev) => bar.addEventListener(ev, () => (hold = false)));
    setInterval(() => {
      if (hold || document.hidden) return;
      msgs[at].classList.remove('is-active');
      at = (at + 1) % msgs.length;
      msgs[at].classList.add('is-active');
    }, 5200);
  });

  /* ---------------------------------------------- WhatsApp: message is written for the visitor */
  const WA_ICON =
    '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.2-4.1A8 8 0 1 1 8.2 19z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M9.2 8.6c.3 3.2 2.6 5.5 5.9 6l1-1.4-1.9-1-.8.7c-.9-.4-1.7-1.2-2.1-2.1l.7-.8-1-1.9z" fill="currentColor"/></svg>';
  const PARCEL_ICON =
    '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>';
  const link = (text) => `https://wa.me/${SITE.whatsapp}${text ? '?text=' + encodeURIComponent(text) : ''}`;
  const hasSizes = (p) => ['dresses', 'tops', 'pants'].includes(p.cat) || (p.cat === 'layers' && !/scarf/i.test(p.name));
  const sizeList = () => (SITE.sizeGuide || []).map((r) => String(r.size)).concat(['44']);

  const orderText = (p, size) => {
    const lines = ["Hi Nixz! I'd like to order:", '', `*${p.name}* (${money(p.price)})`];
    if (p.cat === 'shoes') lines.push('Could you tell me which sizes you have?');
    else if (hasSizes(p)) lines.push(size ? `Size: ${size}${size === '44' ? ' (on request)' : ''}` : "Size: I'm not sure yet, could you help me choose?");
    lines.push('', "Is it available? I'd like to know about courier or PUDO delivery, or collecting it in store at La Lucia Mall.", '', 'Thank you!');
    return lines.join('\n');
  };
  const bubble = (text) => esc(text).replace(/\*(.+?)\*/g, '<b>$1</b>');

  /** The size picker, the message preview and the "Order on WhatsApp" button for one product. */
  const panel = (p) => {
    const text = orderText(p, '');
    const sizes = hasSizes(p)
      ? `<p class="sx-order__label" id="sx-size-label">Your size <span>(optional)</span></p>
  <div class="sx-sizes" role="group" aria-labelledby="sx-size-label">${sizeList()
    .map((s) => `<button class="sx-size" type="button" aria-pressed="false" data-size="${esc(s)}">${esc(s)}${s === '44' ? ' <small>on request</small>' : ''}</button>`)
    .join('')}</div>`
      : '';
    const notice = SITE.deliveryNotice ? `<p class="sx-notice">${PARCEL_ICON}<span>${esc(SITE.deliveryNotice)}</span></p>` : '';
    return `<div class="sx-order" data-sx-order data-slug="${esc(p.slug)}">
  ${notice}
  ${sizes}
  <p class="sx-order__label">Your message <span>(already written for you)</span></p>
  <p class="sx-bubble" data-sx-bubble>${bubble(text)}</p>
  <a class="sx-btn" href="${esc(link(text))}" target="_blank" rel="noopener" data-sx-send>${WA_ICON}<span>Order on WhatsApp</span></a>
  <p class="sx-order__hint">Opens WhatsApp with your order ready to send. Items put on hold must be collected within 3 to 4 working days.</p>
</div>`;
  };

  const catalogue = new Map((N.products || []).map((p) => [p.slug, p]));
  document.addEventListener('click', (e) => {
    const chip = e.target.closest('.sx-size');
    const box = chip && chip.closest('[data-sx-order]');
    const p = box && catalogue.get(box.dataset.slug);
    if (!p) return;
    const wasOn = chip.getAttribute('aria-pressed') === 'true';
    $$('.sx-size', box).forEach((c) => c.setAttribute('aria-pressed', 'false'));
    if (!wasOn) chip.setAttribute('aria-pressed', 'true');
    const text = orderText(p, wasOn ? '' : chip.dataset.size);
    $('[data-sx-bubble]', box).innerHTML = bubble(text);
    $('[data-sx-send]', box).href = link(text);
  });

  window.NixzWA = { link, panel, orderText, hasSizes, money, esc };

  /* --------------------------------------------- WhatsApp channel / Instagram pop-up */
  const pop = $('#sx-pop');
  if (pop && typeof pop.showModal === 'function') {
    const KEY = 'nixz-channel-popup';
    const mode = pop.dataset.remember || '14';
    const days = Number(mode) || 14;
    const store = () => (mode === 'session' ? window.sessionStorage : window.localStorage);
    const seen = () => {
      try {
        const v = store().getItem(KEY);
        return Boolean(v) && (mode === 'session' || Date.now() < Number(v));
      } catch (_) {
        return false; // private windows and blocked storage: simply show it
      }
    };
    const remember = () => {
      try {
        store().setItem(KEY, mode === 'session' ? '1' : String(Date.now() + days * 864e5));
      } catch (_) {
        /* storage unavailable */
      }
    };
    const forced = /[?&]popup(=|&|$)/.test(location.search); // add ?popup to any address to see it again

    if (forced || !seen()) {
      const show = () => {
        if (pop.open) return;
        // Never talk over an open product sheet, photo viewer or menu: try again shortly.
        if (document.querySelector('dialog[open]') || document.body.classList.contains('is-locked')) {
          setTimeout(show, 4000);
          return;
        }
        pop.showModal();
        document.body.classList.add('is-locked');
      };
      setTimeout(show, Math.max(0, Number(pop.dataset.delay) || 6) * 1000);
    }
    pop.addEventListener('click', (e) => {
      if (e.target === pop || e.target.closest('[data-sx-close]') || e.target.closest('[data-sx-join]')) pop.close();
    });
    pop.addEventListener('close', () => {
      remember();
      document.body.classList.remove('is-locked');
    });
  }
})();
