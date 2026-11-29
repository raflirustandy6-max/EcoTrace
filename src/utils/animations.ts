/**
 * Animasi muncul saat digulir (reveal): bagian, kartu, dan baris tabel muncul perlahan dari bawah.
 * Dipasang sekali di main.tsx dan otomatis berlaku untuk elemen baru (misalnya saat pindah halaman).
 * Dimatikan bila pengguna memilih "kurangi gerakan" di perangkatnya.
 */
const SELECTOR = [
  'main section',
  'main [data-testid^="modul-"]',
  'main article',
  'main ul > li.rounded-xl',
  'main ul > li.rounded-2xl',
  'main ol > li',
  'main table tbody tr',
  'main .grid > .rounded-2xl',
  'main .grid > .rounded-xl',
].join(',');

export function installRevealAnimations(): void {
  if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('kk-in');
          io.unobserve(e.target);
        }
      }
    },
    { threshold: 0.12, rootMargin: '0px 0px -60px 0px' }
  );

  const scan = (root: ParentNode) => {
    root.querySelectorAll<HTMLElement>(SELECTOR).forEach((el) => {
      if (el.dataset.kkReveal) return;
      // Hero Beranda punya animasi pembuka sendiri (lihat .kk-hero di index.css).
      if (el.closest('[data-kk-reveal="hero"]')) return;
      // Elemen di dalam elemen lain yang sudah beranimasi tidak dianimasikan dua kali, kecuali baris tabel/daftar.
      const parentReveal = el.parentElement?.closest('[data-kk-reveal]');
      if (parentReveal && !el.matches('tr, li, .grid > *')) return;
      el.dataset.kkReveal = '1';
      const siblings = el.parentElement ? Array.from(el.parentElement.children).filter((c) => c.matches(SELECTOR)) : [];
      const i = Math.max(0, siblings.indexOf(el));
      el.style.setProperty('--kk-delay', `${Math.min(i, 6) * 120}ms`);
      el.classList.add('kk-reveal');
      io.observe(el);
    });
  };

  const start = () => {
    scan(document);
    new MutationObserver((muts) => {
      for (const m of muts) m.addedNodes.forEach((n) => n instanceof HTMLElement && scan(n.parentElement ?? n));
    }).observe(document.body, { childList: true, subtree: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
}

/**
 * Riak (ripple) halus dari titik klik pada tombol dan tautan berbentuk tombol,
 * agar setiap klik terasa ada umpan baliknya. Satu pendengar untuk seluruh halaman.
 */
const PRESSABLE = 'button, [role="button"], [role="tab"], a[class*="rounded"]';

export function installPressRipple(): void {
  if (typeof window === 'undefined') return;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  document.addEventListener(
    'pointerdown',
    (ev) => {
      if (reduce?.matches || ev.button !== 0) return;
      const el = (ev.target as Element | null)?.closest?.<HTMLElement>(PRESSABLE);
      if (!el || (el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true') return;
      const rect = el.getBoundingClientRect();
      if (rect.width < 24 || rect.height < 18) return;
      if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
      const wrap = document.createElement('span');
      wrap.className = 'kk-ripple-wrap';
      wrap.setAttribute('aria-hidden', 'true');
      const dot = document.createElement('span');
      dot.className = 'kk-ripple';
      const size = Math.hypot(rect.width, rect.height) * 2;
      dot.style.width = dot.style.height = `${size}px`;
      dot.style.left = `${ev.clientX - rect.left}px`;
      dot.style.top = `${ev.clientY - rect.top}px`;
      wrap.appendChild(dot);
      el.appendChild(wrap);
      dot.addEventListener('animationend', () => wrap.remove(), { once: true });
      window.setTimeout(() => wrap.remove(), 1000);
    },
    { passive: true }
  );
}
