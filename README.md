# Small Infinity

[Play in your browser](https://omokhoje.com/small-infinity/play/) · [Read about the project](https://omokhoje.com/small-infinity/) · [Omokhoje Amu on GitHub](https://github.com/omokhoje)

![A ladybug and a dewdrop reflecting the house](dist/cover.webp)

How far away would the house feel if you were smaller than a grain of sand? Start at human height, walk up to the house and shrink without moving. Try the same journey as a fairyfly, beetle, cell or bacterium. Open the Atlas to compare the trip with distances in space.

The model counts how many body lengths fit into a real distance and converts that count to an equivalent distance in human body lengths. For a 10-micrometer cell, crossing a penny feels like about 2.1 miles at human scale. The camera gives you human vision at each size. A cell has no eyes. The view illustrates distance.

## Controls

| Action | Phone | Desktop |
| --- | --- | --- |
| Move or turn | Drag the left stick | W and S to move, A and D to turn |
| Look around | Swipe the world | Drag the scene |
| Change body | Tap the current body | Choose a body or press 0–4 |
| Shrink in place | Open the size controls | Press K to start or pause |
| Fly | Pick Fly and tap Take off, then hold the arrows | Pick Fly and use the flight controls |
| Look up and return | Tap Look up, then Look ahead | Same buttons or press U twice |

## Run locally

Serve the static files from the repository root with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [the project page](http://127.0.0.1:8000/small-infinity/) or [the game](http://127.0.0.1:8000/small-infinity/play/) in a WebGL 2 browser. The game loads its own Three.js modules and fonts. The portfolio homepage is hosted separately from this game source.

## Regression checks

Use Node.js 24 and npm from the repository root.

```sh
npm ci --ignore-scripts
npm test
```

The runner finds all `test/*.test.mjs` files. The tests drive the actual game handlers, camera, scene geometry and collision logic. A simulated browser supplies time, input events, graphics and audio interfaces. The control inventory flags new controls that need coverage. The workflow in `.github/workflows/regression.yml` runs the suite on pushes, pull requests and manual dispatches.

For a visual check, temporarily copy `test/screens.html` to `dist/check-phones.html`, serve the site as above and visit [the screen checks](http://127.0.0.1:8000/check-phones.html). Use the portrait and landscape sizes and check the visible controls. Remove the temporary copy before running the release suite.

For an iPhone Safari check, walk toward the house, look up and back, change sizes, take off and steer while swiping the view. Rotate while moving and check that the controls release. Enter a custom speed, open and close the Atlas, put Safari in the background and return. Check for clipped controls, stuck movement, and graphics or audio interruptions. Automated checks alone cannot verify device rendering or performance.

## Credits

Created and directed by [Omokhoje Amu](https://omokhoje.com/). I used [ChatGPT](https://chatgpt.com/) to help design and build the 3D world, create the cover artwork, write code and develop the tests.

The game uses [Three.js](dist/small-infinity/play/LICENSE-three.txt), [Manrope](dist/small-infinity/play/LICENSE-manrope.txt), [IBM Plex Mono](dist/small-infinity/play/LICENSE-ibm.txt) and [Newsreader](dist/fonts/LICENSE). Their license notices are included alongside the files.

© 2026 Omokhoje Amu.
