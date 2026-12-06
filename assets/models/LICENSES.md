# Licences for the files in assets/models

Everything in this folder is CC0 1.0 (public domain dedication). It can be used commercially,
changed and shipped in the app, and no credit is required. Credit is given here anyway.

| File | What it is | Made from | Author | Licence |
| --- | --- | --- | --- | --- |
| `player_male.glb` | Rigged male body (skin texture, eyes, eyebrows) | "Universal Base Characters" [Standard], `Superhero_Male_FullBody.gltf` | Quaternius | CC0 1.0 |
| `player_female.glb` | Rigged female body (skin texture, eyes, eyebrows) | "Universal Base Characters" [Standard], `Superhero_Female_FullBody.gltf` | Quaternius | CC0 1.0 |
| `hair_short.glb` | Hair, short | "Universal Base Characters" [Standard], `Hair_SimpleParted.gltf` | Quaternius | CC0 1.0 |
| `hair_long.glb` | Hair, long | "Universal Base Characters" [Standard], `Hair_Long.gltf` | Quaternius | CC0 1.0 |
| `hair_bun.glb` | Hair, buns | "Universal Base Characters" [Standard], `Hair_Buns.gltf` | Quaternius | CC0 1.0 |
| `hair_buzzed.glb` | Hair, shaved | "Universal Base Characters" [Standard], `Hair_Buzzed.gltf` | Quaternius | CC0 1.0 |
| `player_anims.glb` | Idle, walk, jog, sprint, crouch and jump animations (no mesh) | "Universal Animation Library" [Standard], `UAL1_Standard.glb` | Quaternius | CC0 1.0 |

## Sources

- Universal Base Characters: https://quaternius.com/packs/universalbasecharacters.html
  (download: https://quaternius.itch.io/universal-base-characters). The pack page says
  "Free to use in personal, educational and commercial projects (CC0 License)", the itch.io page lists
  "Creative Commons Zero v1.0 Universal", and the `License_Standard.txt` inside the download says
  "CC0 1.0 Universal (CC0 1.0) Public Domain Dedication".
- Universal Animation Library: https://quaternius.com/packs/universalanimationlibrary.html
  (download: https://quaternius.itch.io/universal-animation-library). Same wording on the pack page and on
  itch.io, and the `License.txt` inside the download says "CC0 1.0 Universal (CC0 1.0) Public Domain Dedication".
- Licence text: https://creativecommons.org/publicdomain/zero/1.0/
- Downloaded and checked on 6 December 2026. Only the free "Standard" versions were used.

## What was changed

The files were cut down for a phone game; nothing was added from any other source.

- Bodies: skin texture reduced from 2048 to 1024 pixels and saved as JPEG; normal and roughness maps and
  unused vertex data removed; eyebrows given a flat colour instead of the hair texture.
- Hair: textures removed (the game gives hair a flat colour) and the mesh moved into the space of the head bone.
- Animations: six clips kept out of 43; the mannequin mesh removed; scale tracks and unused position tracks
  removed; keyframes thinned.

Clothes (shirt, shorts, socks, shoes) are not part of these files: the game paints them onto the body in
`src/view3d.js`. The racket, court and surroundings are also made in code there. The three.js library in
`vendor/three` is under the MIT licence (see `vendor/three/LICENSE`).
