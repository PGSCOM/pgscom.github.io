import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import lenis from './smooth-scroll.js';
gsap.registerPlugin(ScrollTrigger);

// ── Hero: cards de proyectos flotando alrededor del logo ─────────────────────
// Tres capas por card para que las animaciones no se pisen el transform:
//   .hero-card        → posición, entrada, parallax de ratón y scroll (GSAP)
//   .hero-card-tilt   → rotación base + flotación orgánica (GSAP)
//   .hero-card-media  → hover scale (CSS)

function initHero() {
  const cards     = gsap.utils.toArray('.hero-card');
  const logo      = document.getElementById('hero-wordmark');
  if (!logo) return;

  const fadeEls = ['.hero-kicker', '.hero-sub', '.hero-actions', '.hero-scroll-hint']
    .map(s => document.querySelector(s))
    .filter(Boolean);

  // ── Estados iniciales (el preloader cubre la pantalla mientras tanto) ────
  gsap.set(cards, { xPercent: -50, yPercent: -50, autoAlpha: 0, scale: 0.55 });
  cards.forEach(card => {
    const tilt = card.querySelector('.hero-card-tilt');
    gsap.set(tilt, { rotation: parseFloat(card.dataset.rot) || 0 });
  });
  // El render se descubre de izquierda a derecha: primero la P, luego GSCOM
  gsap.set(logo, { clipPath: 'inset(-10% 100% -10% 0%)' });
  gsap.set(fadeEls, { autoAlpha: 0, y: 26 });

  let entered = false;
  let heroVisible = true;
  // Flotación orgánica: tweens repeat:-1, se pausan fuera de pantalla (más
  // abajo) para que el hero no siga animando main thread tras hacer scroll.
  const idleTweens = [];

  function startIdleFloat() {
    cards.forEach(card => {
      const tilt = card.querySelector('.hero-card-tilt');
      const d    = parseFloat(card.dataset.depth) || 1;
      idleTweens.push(gsap.to(tilt, {
        y: gsap.utils.random(10, 20) * (Math.random() < 0.5 ? -1 : 1) * d,
        rotation: `+=${gsap.utils.random(-3, 3)}`,
        duration: gsap.utils.random(3, 5),
        yoyo: true, repeat: -1, ease: 'sine.inOut',
        delay: gsap.utils.random(0, 1.5),
        paused: !heroVisible,
      }));
    });
  }

  function entrance() {
    if (entered) return;
    entered = true;

    // Si hay preloader, su P vuela hasta la P del wordmark (preloader.js): al
    // aterrizar se muestra la P de debajo y GSCOM se despliega a su derecha.
    // Sin preloader (?sincarga, volver atrás) el barrido empieza desde cero.
    const desplegar = (desdeP) => {
      if (desdeP) gsap.set(logo, { clipPath: 'inset(-10% 87.25% -10% 0%)' });
      gsap.to(logo, {
        clipPath: 'inset(-10% 0% -10% 0%)', duration: desdeP ? 0.9 : 1.3, ease: 'power3.inOut',
        onComplete() { gsap.set(logo, { clearProps: 'clipPath' }); },
      });
    };
    if (document.getElementById('preloader')) {
      let hecho = false;
      const una = (desdeP) => { if (!hecho) { hecho = true; desplegar(desdeP); } };
      window.addEventListener('pl-aterriza', () => una(true), { once: true });
      // Red de seguridad: el logo nunca se queda oculto. En el reloj de GSAP (como
      // el vuelo de la P) para que una pestaña en segundo plano no la adelante.
      gsap.delayedCall(3, () => una(false));
    } else {
      desplegar(false);
    }

    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl
      .to(cards, {
        autoAlpha: 1, scale: 1, duration: 1,
        ease: 'back.out(1.4)',
        stagger: { each: 0.08, from: 'random' },
      }, 0.2);

    fadeEls.forEach((el, i) => {
      tl.to(el, { autoAlpha: 1, y: 0, duration: 0.55 }, 0.55 + i * 0.12);
    });

    tl.call(startIdleFloat);
  }

  // ── Visibilidad del hero: pausa la flotación fuera de pantalla ──────────
  ScrollTrigger.create({
    trigger: '.main-container',
    start: 'top top', end: 'bottom top',
    onToggle: self => {
      heroVisible = self.isActive;
      idleTweens.forEach(t => (heroVisible ? t.play() : t.pause()));
    },
  });

  // ── Parallax de ratón (solo puntero fino, fuera del hero se pausa) ───────
  if (window.matchMedia('(pointer: fine)').matches && cards.length) {
    const setters = cards.map(card => ({
      x: gsap.quickTo(card, 'x', { duration: 0.9, ease: 'power3' }),
      y: gsap.quickTo(card, 'y', { duration: 0.9, ease: 'power3' }),
      d: parseFloat(card.dataset.depth) || 1,
    }));

    window.addEventListener('pointermove', (e) => {
      if (!heroVisible || !entered) return;
      const nx = e.clientX / window.innerWidth  - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      for (const s of setters) { s.x(nx * 46 * s.d); s.y(ny * 28 * s.d); }
    }, { passive: true });
  }

  // ── Salida con scroll: cada profundidad sube a distinta velocidad ────────
  const exit = gsap.timeline({
    scrollTrigger: {
      trigger: '.main-container',
      start: 'top top', end: 'bottom top',
      scrub: 0.8,
    },
  });
  cards.forEach(card => {
    const d = parseFloat(card.dataset.depth) || 1;
    exit.to(card, { yPercent: -(50 + 55 * d), ease: 'none' }, 0);
  });
  exit.to('.content', { yPercent: -22, autoAlpha: 0.15, ease: 'none' }, 0);
  exit.to('.hero-scroll-hint', { autoAlpha: 0, ease: 'none', duration: 0.25 }, 0);

  // ── Botón "Ver proyectos": scroll suave para no saltarse las animaciones ──
  // En vez de saltar directo a la cronología (lo que se salta el zoom de
  // galaxia y la salida de las cards), recorremos la página despacio con
  // Lenis; si el usuario interactúa, Lenis le devuelve el control.
  const cta = document.querySelector('.hero-cta');
  if (cta) {
    cta.addEventListener('click', (e) => {
      const target = document.querySelector('#proyectos-mapa') || document.querySelector('#proyectos');
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, {
        duration: 7,
        easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
      });
    });
  }

  // El preloader dispara la entrada; fallback por si ya no existe
  if (!document.getElementById('preloader')) {
    entrance();
  } else {
    window.addEventListener('loading-done', entrance, { once: true });
    setTimeout(entrance, 9000); // red de seguridad si el preloader falla
  }
}

// Astro emite este bloque como <script type="module">, ya diferido por el
// navegador: se ejecuta tras parsear el HTML, sin esperar a DOMContentLoaded.
initHero();
