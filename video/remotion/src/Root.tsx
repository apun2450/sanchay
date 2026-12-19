import { Composition } from 'remotion'
import { Film } from './Film'
import { FPS, TOTAL } from './timeline'
import '@fontsource/hind/400.css'
import '@fontsource/hind/500.css'
import '@fontsource/hind/600.css'
import '@fontsource/hind/700.css'

export const Root = () => <Composition id="SanchayLaunch" component={Film} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1920} height={1080} />
