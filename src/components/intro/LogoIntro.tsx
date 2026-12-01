// The logo intro (Dave, 2026-12-01): on every landing and every refresh the animated logo plays
// once, centred on a white screen, then fades away to show the app.
// It is plain CSS (globals.css, .pace-intro), so it starts on the first paint, before React loads,
// and it stays gone while moving between pages. Reduced motion skips it.
import {Center} from '@astryxdesign/core/Center';
import {LOGO_ANIMATION_SVG} from './logo-animation-svg';

// Center has no dangerouslySetInnerHTML in its types, but passes it to its element.
const svg = {dangerouslySetInnerHTML: {__html: LOGO_ANIMATION_SVG}} as object;

export function LogoIntro() {
  return (
    <Center className="pace-intro" aria-hidden="true">
      <Center className="pace-intro-logo" {...svg}>{undefined}</Center>
    </Center>
  );
}
