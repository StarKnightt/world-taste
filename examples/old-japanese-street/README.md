# Old Japanese street at blue hour

A narrow street of wooden townhouses just after sunset, with cream and red paper lanterns swaying in a light breeze and a pagoda at the far end.

![Looking down the street at eye level](screenshots/hero.jpg)

| | |
|---|---|
| ![Close to a lantern](screenshots/motion.jpg) | ![Above the lower roofs](screenshots/wide.jpg) |

## Run it

```
npx serve examples/old-japanese-street
```

Drag to look around. Keys 1 to 5 switch cameras (`hero`, `wide`, `detail`, `away`, `motion`) and reset the view, or open `/?cam=hero`. Click once for sound.

## How it was made

- **Model:** Claude Opus 5.6 in Claude Code, with the world-taste skill
- **Prompt:** "Build a small example 3D world with screenshots, using Sculta for the models and three.js post-processing." From the directions the skill offered, I picked 18, Old Japanese street at blue hour.

```
WORLD:      a narrow street of old wooden townhouses
TIME:       blue hour, clear, just after sunset
HERO SHOT:  eye level down the street, lanterns glowing on both sides
DIRECTION:  18. Old Japanese street at blue hour
CAMERA:     eye level
DIALS:      REALISM 6 · DENSITY 7 · LIFE 4
```

The houses, pagoda, lanterns and small props are modelled in [Sculta](https://github.com/wrong-nebula/sculta). `street.sculta` is the source; to rebuild the model after a change:

```
npx sculta-3d eval --strict --scene --out street.glb street.sculta
```

## What the check caught

- The first pagoda was too tall and thin. A photo of Yasaka-dori in Kyoto showed close storeys and roof corners that sweep up.
- Wood and roof tiles were almost black. Night photos show warm brown wood, so the colours and the sky light went up.
- It ran at 21 fps. Nothing that casts a shadow moves, so shadows are now drawn once. It now runs at about 30 fps at 1280x720 on Intel UHD integrated graphics.
