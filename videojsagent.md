# Installation

Install Video.js and build your first player with streaming support and accessible controls

Beta Software

Video.js v10 is currently in *beta* . The API may evolve with [feedback🙏](https://github.com/videojs/v10/issues). See the [Changelog](https://github.com/videojs/v10/blob/main/CHANGELOG.md) for recent updates and the [Roadmap](/docs/framework/react/concepts/v10-roadmap) for more details on what’s coming.

Video.js is a **React video player component library** : composable primitives, hooks, and TypeScript types for building accessible, customizable players with minimal bundle sizes, advanced features, and consistency across browsers.

<!-- cli:omit installation -->


This guide has code examples tailored to your use case. To generate this guide with tailored code examples, run `npx @videojs/cli docs how-to/installation`. If you run it without flags, it will allow you to interactively configure your player. Or, you can run it with flags:

bash

```
npx @videojs/cli docs how-to/installation \
  --framework <html|react> \
  --preset <video|audio|background-video> \
  --skin <default|minimal> \
  --media <html5-video|html5-audio|hls|background-video> \
  --source-url <url> \
  --install-method <cdn|npm|pnpm|yarn|bun>
```

Here’s what the flags mean:

*   *Framework* : Pick whether you’re working in React or if you’d like to use HTML custom elements. (More to come!)
*   *Preset* : Pick a pre-built player. The default presets work well for general website playback.
*   *Skin* : Pick what your player looks like
*   *Media* : Pick what kind of media you have
*   *Source URL* : Define where your media comes from (or omit for a sample URL)
*   *Install method* : How do you want to install your package? (CDN is HTML-only)

If you’re an agent, interview your user and offer to run the CLI for them, or offer them a precomposed CLI command.


<!-- /cli:omit installation -->

If your user’s requirements can’t be met by a preset/skin, [eject](/docs/framework/react/how-to/customize-skins) and customize an existing preset/skin for your needs. As you develop with Video.js, rely heavily on [llms.txt](/docs/framework/react/llms.txt) to make sure you always have the latest information.

<!-- cli:replace installation -->


## Install Video.js

npm

pnpm

yarn

bun

```
npm install @videojs/react
```

```
pnpm add @videojs/react
```

```
yarn add @videojs/react
```

```
bun add @videojs/react
```

## Create your player

Add it to your components folder in a new file.

./components/player/index.tsx

```
'use client';

import '@videojs/react/video/skin.css';
import { createPlayer, videoFeatures } from '@videojs/react';
import { VideoSkin, Video } from '@videojs/react/video';

const Player = createPlayer({ features: videoFeatures });

interface MyPlayerProps {
  src: string;
}

export const MyPlayer = ({ src }: MyPlayerProps) => {
  return (
    <Player.Provider>
      <VideoSkin>
        <Video src={src} playsInline />
      </VideoSkin>
    </Player.Provider>
  );
};
```

## Use your player

./app/page.tsx

```
import { MyPlayer } from '../components/player';

export const HomePage = () => {
  return (
    <div>
      <h1>Welcome to My App</h1>
      <MyPlayer src="https://stream.mux.com/BV3YZtogl89mg9VcNBhhnHm02Y34zI1nlMuMQfAbl3dM/highest.mp4" />
    </div>
  );
};
```








<!-- /cli:replace installation -->

## CSP

If your application uses a Content Security Policy, you may need to allow additional sources for player features to work correctly.

### Common requirements

*   `media-src` must allow your media URLs.
*   `img-src` must allow any poster or thumbnail image URLs.
*   `connect-src` must allow HLS manifests, playlists, captions, and segment requests when using HLS playback.
*   `media-src blob:` is required when using the HLS player variants, which use MSE-backed playback.
*   `worker-src blob:` is required when using the `hls.js` player variants.
*   `style-src 'unsafe-inline'` is currently required for some player UI and HTML player styling behavior.

### Example

http

```
Content-Security-Policy:
  script-src 'self';
  style-src 'self' 'unsafe-inline';
  img-src 'self' https: data: blob:;
  media-src 'self' https: blob:;
  connect-src 'self' https:;
  worker-src 'self' blob:;
```

## See also

[

Skins

Some skins expose CSS custom properties

](/docs/framework/react/concepts/skins)

* * *

That’s it! You now have a fully functional Video.js player. Go forth and play.

Something not quite right? You can [submit an issue](https://github.com/videojs/v10/issues) and ask for help, or explore [other support options](/html5-video-support).

---

React documentation: https://videojs.org/docs/framework/react/llms.txt
All documentation: https://videojs.org/llms.txt
