// Indicador de scroll: el balanceo vive en CSS (proyecto-detalle.css), aquí
// solo se oculta al empezar a bajar. Antes usaba GSAP, que era lo único que
// lo cargaba en las fichas (~27 KB gzip).
const hint = document.querySelector('.pd-scroll-hint');

if (hint) {
	let pendiente = false;
	const actualizar = () => {
		pendiente = false;
		hint.classList.toggle('oculto', window.scrollY >= 40);
	};

	actualizar();
	window.addEventListener('scroll', () => {
		if (!pendiente) {
			pendiente = true;
			requestAnimationFrame(actualizar);
		}
	}, { passive: true });
}
