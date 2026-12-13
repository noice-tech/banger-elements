import {SceneComposition, type ElementRegistry} from './scene-composition';
import {sceneElements} from './elements';
import {buildScene, initialState, type SceneState} from './model';
import {sceneById} from './scenes';

export const SceneVideo = ({id, state}: {id: string; state?: Partial<SceneState>}) => {
	const spec = sceneById(id);
	return (
		<SceneComposition
			scene={buildScene(spec, {...initialState(spec), ...state})}
			elements={sceneElements as unknown as ElementRegistry}
		/>
	);
};
