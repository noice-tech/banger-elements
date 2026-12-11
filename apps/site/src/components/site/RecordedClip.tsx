import {media} from '../../lib/media';
export const RecordedClip = ({slug, note}: {slug: string; note: string}) => (
	<>
		<div className="preview-stage" data-ready="true">
			<video
				className="preview-player"
				controls
				loop
				muted
				playsInline
				preload="metadata"
				poster={media(`posters/${slug}.webp`)}
				style={{display: 'block', width: '100%', aspectRatio: '16 / 9'}}
			>
				<source src={media(`previews/${slug}.webm`)} type="video/webm" />
			</video>
		</div>
		<p className="control-note preview-note" role="note">
			{note}
		</p>
	</>
);
