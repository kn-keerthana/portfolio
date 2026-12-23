# Keerthana K N, portfolio

Angular 22, three.js for the hands and paper, two self-hosted typefaces. No other dependencies.

## Run it

Needs Node 22.22 or newer (or 24.15+).

    npm install
    npm start

Open http://localhost:4200.

## Change details

All wording is in `src/app/core/portfolio.content.ts`. The 3D sheet, the text version and the
contact strip read from it. A value left as `''` or `[]` does not appear.

To update the resume download, replace `public/KeerthanaKN_Resume.pdf`.

## Publish it

    npm run build

Upload `dist/keerthana-portfolio/browser` to Netlify, Vercel, GitHub Pages or any static host.

## Where things are

    src/app/core/              content, animation loop, navigation, line-pattern maths
    src/app/sections/opening/  hero (pleats.ts), 3D sheet and hands (paper-scene.ts, paper-shaders.ts),
                               the printed resume (sheet-painter.ts), text version (resume-text.ts)
    src/app/shared/            cursor, navigation bar, magnetic buttons

## Credits

Hand model: WebXR Input Profiles, generic-hand (MIT, Copyright 2019 Amazon), re-posed and
re-shaded here. Its licence is in `public/models/LICENSE.txt`.
Typefaces: Anybody and Piazzolla, SIL Open Font License.
