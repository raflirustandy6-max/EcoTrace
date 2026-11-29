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
    { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
  );

  const scan = (root: ParentNode) => {
    root.querySelectorAll<HTMLElement>(SELECTOR).forEach((el) => {
      if (el.dataset.kkReveal) return;
      // Elemen di dalam elemen lain yang sudah beranimasi tidak dianimasikan dua kali, kecuali baris tabel/daftar.
      const parentReveal = el.parentElement?.closest('[data-kk-reveal]');
      if (parentReveal && !el.matches('tr, li, .grid > *')) return;
      el.dataset.kkReveal = '1';
      const siblings = el.parentElement ? Array.from(el.parentElement.children).filter((c) => c.matches(SELECTOR)) : [];
      const i = Math.max(0, siblings.indexOf(el));
      el.style.setProperty('--kk-delay', `${Math.min(i, 6) * 70}ms`);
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
