import {useRef, type FocusEvent, type PointerEvent} from 'react';

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)');

/** Plays a preview only while its card is hovered or focused, then rewinds it to the poster. */
export const useHoverPlay = () => {
	const video = useRef<HTMLVideoElement>(null);
	const start = () => {
		if (video.current && !reducedMotion().matches) void video.current.play().catch(() => {});
	};
	const stop = () => {
		if (!video.current) return;
		video.current.pause();
		video.current.currentTime = 0;
	};
	return {
		video,
		hoverProps: {
			onPointerEnter: (event: PointerEvent) => {
				if (event.pointerType !== 'touch') start();
			},
			onPointerLeave: stop,
			onFocus: start,
			onBlur: (event: FocusEvent) => {
				if (!event.currentTarget.contains(event.relatedTarget)) stop();
			},
		},
	};
};
