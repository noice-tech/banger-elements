const MAX_WIDTH = 132;
const MAX_HEIGHT = 88;

/** Drag the element's poster instead of a snapshot of the control being dragged. */
export function setElementDragImage(dataTransfer: DataTransfer, poster: HTMLImageElement | null) {
	if (!poster?.complete || !poster.naturalWidth || !poster.naturalHeight) return;
	const scale = Math.min(1, MAX_WIDTH / poster.naturalWidth, MAX_HEIGHT / poster.naturalHeight);
	const width = poster.naturalWidth * scale;
	const height = poster.naturalHeight * scale;
	const image = document.createElement('img');
	image.src = poster.src;
	image.style.cssText = `display: block; width: ${width}px; height: ${height}px`;
	// EXTERNAL: browsers draw a bare <img> drag image at its natural size, so wrap it.
	const wrapper = document.createElement('div');
	wrapper.style.cssText = `position: fixed; top: -1000px; left: -1000px; width: ${width}px; height: ${height}px`;
	wrapper.append(image);
	document.body.append(wrapper);
	dataTransfer.setDragImage(wrapper, width / 2, height / 2);
	requestAnimationFrame(() => wrapper.remove());
}
