import type {ComponentType, SVGProps} from 'react';

// From the Deck Walkthrough Kit (Melio prototype), rebuilt with Astryx.
// A paragraph is a string. A bullet is an icon with its text. A photo is a round image on its own line.
// A paragraph can end with a small gif.
export type WalkthroughBlock =
  | string
  | {icon: ComponentType<SVGProps<SVGSVGElement>>; text: string}
  | {photo: string; alt: string}
  // A paragraph that ends with a small animated GIF, as tall as the text (the Carlton dance on the last step).
  | {text: string; gif: string; alt: string};

// A chip opens a place in the app. `P` is the app's own list of place ids.
export type WalkthroughPlace<P extends string = string> = {id: P; label: string};

export type WalkthroughStep<P extends string = string> = {
  title: string;
  body: WalkthroughBlock[];
  places?: WalkthroughPlace<P>[];
};
