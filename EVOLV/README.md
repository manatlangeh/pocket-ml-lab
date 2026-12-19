# EVOLV

**What happens if you cut the food supply in half?** You might expect fewer creatures. On some runs you end up with more food than before, floating in an empty ocean.

[Play EVOLV in your browser](https://evolv-manatlangeh.wakingchalk64.chatgpt.site) · [Read the simulation code](ocean.js) · [Run a controlled experiment](experiment.js)

![Mint gliders, coral hunters and gold plankton in the ocean at 30 simulated seconds](reef.jpg)

## Your first minute

1. Pause the ocean. Click a mint **glider** or a coral **hunter**. Its dashed circle shows how far it can see. The line points to its food.
2. Click **Follow** and resume. Watch its energy and the little brain diagram. A glider gets energy from gold plankton. A hunter gets energy from gliders.
3. Return to **World** and choose **Split world**. Both oceans start with the same creatures, memories of previous births, food and random generator states. Both advance on the same clock.
4. Leave A alone. In B, set food growth to 40%. Choose 5× speed. Watch which population falls first. **Show traits** compares the average speed, sight and size of the survivors.
5. Try to rescue B with a bloom or introduce new founders. **End split** lets you keep either ocean.

## What makes this AI?

Imagine a glider sees food on the left and a hunter approaching from behind. It has to choose a turn and a swimming effort. A small neural network makes that choice 20 times per simulated second.

| Stage | What happens |
| --- | --- |
| Sense | Six numbers describe food direction, food proximity, escape direction, danger, energy and a rhythmic drift signal. |
| Decide | Five hidden neurons combine those signals. Each multiplies inputs by weights, adds a bias and applies tanh to keep the result between −1 and 1. |
| Act | Two outputs control turning and thrust. Speed and body size affect the resulting motion. |
| Survive | Swimming fast, seeing far and growing large cost energy. Crowded hunter populations spend extra energy competing. |
| Reproduce | At age five seconds or older, a swimmer with 106 energy can spend 55 to produce a child with 48 energy. |

A swimmer has **50 inherited numbers**. Its network has 35 parameters in the first layer and 12 in the second, plus three body traits. At the default mutation setting, each number has a 12% chance of changing at birth. That averages six changes per child. Set it to zero to see what selection alone can do.

The founders start with simple chase and escape reflexes. Each individual keeps its brain throughout its life. Evolution happens across generations as some families leave more surviving offspring. A trait can become common through luck too. Try several seeds before drawing conclusions.

## A surprising result you can reproduce

Seed 335 starts with 43 gliders and 9 hunters. The opening scene runs the first 30 seconds automatically. In this example the worlds split at exactly 30 seconds. A keeps 100% food growth and B gets 40%.

| Simulated time | A gliders / hunters | B gliders / hunters | A / B plankton |
| --- | --- | --- | --- |
| 30 s | 50 / 15 | 50 / 15 | 85 / 85 |
| 60 s | 57 / 11 | 23 / 12 | 70 / 53 |
| 90 s | 54 / 12 | 0 / 6 | 68 / 156 |
| 120 s | 59 / 2 | 0 / 0 | 57 / 197 |

By 90 seconds, B has no gliders to eat the plankton. The remaining hunters starve, and uneaten plankton accumulates. This is one outcome in a fictional model. Timing, seed and floating-point differences can change the result.

## Controls

| Control | Effect |
| --- | --- |
| Bloom / Meteor | Choose a spot to add up to 55 plankton or clear a circular region. |
| Drought | Stop new food for 20 simulated seconds. Click again to end early. |
| Gravity | Pull swimmers down with positive values or up with negative ones. |
| Introduce | Place six gliders or two hunters, subject to the population limit. |
| Space / period / 1–4 | Pause or resume, step one tick, or select a playback speed. |
| Wheel or + and − | Zoom. Drag to pan. Click the zoom value to reset. |
| Save CSV | Download up to two minutes of population counts. In split mode the export starts at the split. |

## Run it yourself

Download the repository and open **EVOLV/index.html** in a modern browser. Keep the files together. No install, server, training data or API key is needed. Reloading resets the run.

For the tests and the exact experiment above, use Node.js 20 or newer from this folder.

```sh
node --test ocean.test.js
node experiment.js 335
node experiment.js 51
```

## Where to start reading

- [ocean.js](ocean.js) contains the entire simulation. Start at `step`, then follow `think`, `move` and `inherit`. Separate random streams keep the weather independent of births and drawing.
- [art.js](art.js) draws the reef, fins, tentacles, food and sight rings with Canvas 2D. The image above was rendered from the simulation.
- [desk.js](desk.js) connects the controls, time steps, chart and creature inspector. Splitting copies the whole world with `structuredClone`.
- [ocean.test.js](ocean.test.js) checks inheritance, weather, predation, disturbances and population accounting.

The ocean holds up to 170 swimmers and 240 plankton. Nearest-neighbor search scans the available targets each tick. A spatial grid would be the first change to try for a much larger world. The species are fixed and the energy rules are invented for this experiment.

Typography uses [Space Grotesk](fonts/OFL.txt). Built with AI coding assistance for [manatlangeh](https://github.com/manatlangeh).
