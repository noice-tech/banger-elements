import {useEffect, useState} from 'react';
import {DEMO_SONG_AUDIO} from './examples';

type LocalAsset = {name: string; url: string};

export function usePreviewAudio() {
	const [localAudio, setLocalAudio] = useState<LocalAsset | null>(null);

	useEffect(
		() => () => {
			if (localAudio) URL.revokeObjectURL(localAudio.url);
		},
		[localAudio],
	);

	return {
		audioUrl: DEMO_SONG_AUDIO,
		localAudio,
		chooseAudio: (file: File) => setLocalAudio({name: file.name, url: URL.createObjectURL(file)}),
		clearAudio: () => setLocalAudio(null),
		resetAudio: () => setLocalAudio(null),
	};
}

export function usePreviewImage() {
	const [imageFile, setImageFile] = useState<File | null>(null);
	const [localImage, setLocalImage] = useState<LocalAsset | null>(null);
	const [imageError, setImageError] = useState('');

	useEffect(() => {
		setLocalImage(null);
		setImageError('');
		if (!imageFile) return;
		const url = URL.createObjectURL(imageFile);
		const image = new Image();
		let active = true;
		image.onload = () => {
			if (active) setLocalImage({name: imageFile.name, url});
		};
		image.onerror = () => {
			if (active)
				setImageError('This image could not be opened. Try a PNG, JPEG, WebP, or SVG file.');
		};
		image.src = url;
		return () => {
			active = false;
			image.onload = null;
			image.onerror = null;
			URL.revokeObjectURL(url);
		};
	}, [imageFile]);

	return {imageFile, setImageFile, localImage, imageError};
}
