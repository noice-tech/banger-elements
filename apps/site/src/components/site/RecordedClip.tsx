import {media} from '../../lib/media';
import {stage} from '../preview/styles';
import {controlNote} from '../ui';
export const RecordedClip = ({slug, note}: {slug: string; note: string}) => (
	<>
		<div className={stage} data-preview>
			<video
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
		<p className={controlNote} role="note">
			{note}
		</p>
	</>
);
