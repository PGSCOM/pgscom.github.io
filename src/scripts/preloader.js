import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin.js';
gsap.registerPlugin(DrawSVGPlugin);

// El overlay viene renderizado desde el servidor (index.astro) para que cubra
// la pantalla desde el primer paint; el trazo de la P avanza con DrawSVG al ritmo de la carga real.

function dispatchDone() {
  document.documentElement.style.overflow = '';
  // Flag para listeners que se registran tarde (p. ej. tras un await)
  window.__loadingDone = true;
  window.dispatchEvent(new CustomEvent('loading-done'));
}

// Caja de la letra P dentro del render PGSCOM, medida sobre el alfa de
// pgscom-fija-424.png (salida de Blender, fuera del repo: PGSCOM-logo/salida/
// wordmarks/): fracciones del ancho y del alto del vídeo.
const P_WORDMARK = { x0: 0.002, x1: 0.1281, y0: 0.0118, y1: 0.9882 };
// La misma letra dentro del recorte del preloader (318×422, 4 px de margen)
const P_RECORTE = { x0: 4 / 318, x1: 316 / 318, y0: 4 / 422, y1: 418 / 422 };

// Salida: la P de carga (recortada del mismo render que el wordmark) encoge y
// vuela hasta encajar sobre la P del hero, que aparece debajo al aterrizar.
// El destino se mide en el momento: vale para cualquier tamaño de pantalla.
function salida(pre, caja, fill) {
  const tl = gsap.timeline();
  const media = document.querySelector('#hero-wordmark :is(img, video)');
  if (!media || !fill) {
    // Sin vuelo: el hero debe desplegar su logo igualmente, sin esperar a su red de seguridad
    return tl.call(() => window.dispatchEvent(new CustomEvent('pl-aterriza')))
      .to(pre, { autoAlpha: 0, duration: 0.5 }).call(() => pre.remove());
  }

  let f = null;
  const medir = () => {
    const r0 = caja.getBoundingClientRect();
    const fr = fill.getBoundingClientRect();
    const g = {
      left: fr.left + fr.width * P_RECORTE.x0, width: fr.width * (P_RECORTE.x1 - P_RECORTE.x0),
      top: fr.top + fr.height * P_RECORTE.y0, height: fr.height * (P_RECORTE.y1 - P_RECORTE.y0),
    };
    const m = media.getBoundingClientRect();
    const t = {
      cx: m.left + m.width * (P_WORDMARK.x0 + P_WORDMARK.x1) / 2,
      cy: m.top + m.height * (P_WORDMARK.y0 + P_WORDMARK.y1) / 2,
      h: m.height * (P_WORDMARK.y1 - P_WORDMARK.y0),
    };
    const s = t.h / g.height;
    // Con origen en la esquina del SVG: centro del glifo → centro de la P destino
    f = {
      scale: s,
      x: t.cx - r0.left - (g.left + g.width / 2 - r0.left) * s,
      y: t.cy - r0.top - (g.top + g.height / 2 - r0.top) * s,
    };
  };

  // Mismo bucle (187 frames a 30 fps) en los dos vídeos: se sincronizan al
  // despegar para que al aterrizar coincidan también los reflejos del cristal.
  const sincronizar = () => {
    if (media.tagName === 'VIDEO' && fill.tagName === 'VIDEO' && fill.duration) {
      media.currentTime = fill.currentTime;
    }
  };

  return tl
    .call(medir)
    .call(sincronizar)
    .to(caja, {
      x: () => f.x, y: () => f.y, scale: () => f.scale,
      transformOrigin: '0 0', duration: 1.15, ease: 'power3.inOut',
    })
    .to(pre, { backgroundColor: 'rgba(245, 245, 247, 0)', duration: 0.8, ease: 'power1.inOut' }, '<0.1')
    .call(() => window.dispatchEvent(new CustomEvent('pl-aterriza')))
    .to(caja, { opacity: 0, duration: 0.3, ease: 'power1.out' })
    .call(() => pre.remove());
}

function initPreloader() {
  const pre = document.getElementById('preloader');
  if (!pre) { dispatchDone(); return; }

  const caja    = pre.querySelector('.pl-caja');
  const draws   = [...pre.querySelectorAll('.pl-draw')];
  let fill      = pre.querySelector('.pl-fill');
  // Safari no pinta el alfa de VP9: ahí se queda la imagen fija (también
  // Chrome/Firefox de iOS, que son WebKit)
  if (fill && !/^((?!chrome|android).)*safari/i.test(navigator.userAgent)) {
    const v = document.createElement('video');
    v.muted = true; v.loop = true; v.autoplay = true; v.playsInline = true;
    v.setAttribute('muted', '');
    v.poster = fill.src; v.src = fill.dataset.plVideo; v.className = fill.className;
    fill.replaceWith(v);
    fill = v;
  }
  const outline = pre.querySelectorAll('.pl-outline');

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);
  document.documentElement.style.overflow = 'hidden';

  gsap.set(draws, { drawSVG: '0%', visibility: 'visible' });
  gsap.set(fill, { opacity: 0 });

  const state = { p: 0 };
  // Fases en orden (data-fase); dentro de una fase los trazados avanzan a la
  // vez y acaban juntos. Cada fase dura en proporción a su trazado más largo.
  const fases = [];
  draws.forEach((d) => {
    const n = +d.dataset.fase || 0;
    (fases[n] ??= { trazos: [], largo: 0 }).trazos.push(d);
    fases[n].largo = Math.max(fases[n].largo, d.getTotalLength());
  });
  const total = fases.reduce((a, f) => a + f.largo, 0);
  const render = () => {
    let resto = (state.p / 100) * total;
    for (const f of fases) {
      const k = Math.max(0, Math.min(1, resto / f.largo));
      resto -= f.largo;
      gsap.set(f.trazos, { drawSVG: `0% ${k * 100}%` });
    }
  };

  // El trazo avanza hasta 90 mientras carga de verdad; el 100 llega con el load real
  const crawl = gsap.to(state, { p: 90, duration: 2.6, ease: 'power1.inOut', onUpdate: render });

  // El vídeo del zoom de scroll (galaxia-scroll.js) se precarga en paralelo;
  // se espera a que tenga buffer suficiente, pero con tope para no colgar la
  // pantalla de carga si la red va lenta o el vídeo falla.
  const scrubReady = Promise.race([
    window.__galaxiaScrubDone
      ? Promise.resolve()
      : new Promise(r => window.addEventListener('galaxia-scrub-ready', r, { once: true })),
    new Promise(r => setTimeout(r, 4000)),
  ]);

  // Tope duro sobre TODA la espera: si algún subrecurso se cuelga (p. ej.
  // `load` nunca dispara porque una fuente externa no responde), la pantalla
  // de carga no debe quedarse bloqueando el scroll para siempre.
  const ready = Promise.race([
    Promise.all([
      document.readyState === 'complete'
        ? Promise.resolve()
        : new Promise(r => window.addEventListener('load', r, { once: true })),
      document.fonts?.ready ?? Promise.resolve(),
      scrubReady,
      new Promise(r => setTimeout(r, 1700)), // duración mínima para que la intro respire
    ]),
    new Promise(r => setTimeout(r, 8000)),
  ]);

  ready.then(() => {
    crawl.kill();
    gsap.timeline()
      .to(state, { p: 100, duration: 0.5, ease: 'power2.out', onUpdate: render })
      .to(fill, { opacity: 1, duration: 0.45, ease: 'power2.inOut' }, '-=0.1')
      .to([...draws, ...outline], { opacity: 0, duration: 0.35, ease: 'power1.out' }, '<0.15')
      // El hero arranca su entrada debajo mientras la P vuela a su sitio
      .add(dispatchDone, '+=0.1')
      .add(salida(pre, caja, fill));
  });
}

// Bfcache: si el navegador restaura la página, el preloader ya no pinta nada
window.addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  document.getElementById('preloader')?.remove();
  document.documentElement.style.overflow = '';
});

// Astro emite este bloque como <script type="module">, ya diferido por el
// navegador: se ejecuta tras parsear el HTML, sin esperar a DOMContentLoaded.
initPreloader();
