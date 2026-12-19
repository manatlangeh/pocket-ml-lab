# EVOLV

**Can a family you design survive a winter in a divided ocean?** Build a swimmer, release it into the reef and see which traits its descendants keep. Two identical oceans let you change one condition and watch the results diverge.

[Play EVOLV in your browser](https://evolv-manatlangeh.wakingchalk64.chatgpt.site) · [Read the simulation code](ocean.js) · [Run a controlled experiment](experiment.js)

![Cool-coloured gliders, warm-coloured hunters and gold plankton in the ocean at 30 simulated seconds](reef.jpg)

## Try it in a minute

1. **Create life** opens the lab. Choose **Ember**, name your family and try turning loyalty up under **Mind**. Choose **Place in ocean** and tap near a group of gliders.
2. Click **Follow**. The ring shows sight, a dashed line points to the current target and a purple line connects the closest peer in range. A red circle marks remembered danger. A light pulse carries a location to nearby swimmers.
3. Select **Explore family tree**. Follow links to children and ancestors, check trait changes and see how many swimmers are alive in each branch. If the founder dies, use **World → Family trees**. Named families appear first.
4. **Split world** copies the population, environment, family history and random generator states. Both oceans advance on the same clock. Only B responds to your interventions.
5. Try **Planet → Raise ridge** in B. Let it run at 5× and compare east and west. The ridge blocks swimming, local targeting, signals and births across the boundary. The two sides still share global weather and population limits. End the split to keep either ocean.

![The creature designer showing an Ember hunter with three eye pairs](creator.jpg)

## How to read a swimmer

The **Motion**, **Body** and **Mind** controls set 18 traits. Babies inherit those numbers and the parent's 62 neural parameters. Try comparing the fast **Comet**, the armoured **Bastion** and the social hunter **Ember**.

| Trait | Effect |
| --- | --- |
| Fin pairs, eyes and body width | Turning, sight and bite reach. Rounded counts can change when a small mutation crosses a threshold. |
| Armour, spines and camouflage | Armour reduces cold and vent costs. Spines and armour reduce the energy a hunter gets from its catch. Camouflage shortens detection range. Defences cost energy. |
| Pigment, pattern and tail length | Visual markers that can drift across generations. Colours stay within the glider or hunter palette. |
| Intelligence | A slider for sensory range and danger memory lasting 1–10 simulated seconds. |
| Aggression and metabolism | Affect movement speed. Higher metabolism also increases energy use. |
| Sociability, loyalty and territory | Affect light signals, following a peer, sharing meals, defending home waters and returning home. |

## What is programmed and what can emerge?

Two hunters can pursue the same glider after a light signal. On a coordinated catch within range, a hunter with loyalty above 42% shares energy with its partner. A less loyal hunter keeps the catch. Gliders can school, warn one another about danger and steer away from a location after the threat leaves. The **Planet** tab counts these interactions. Schooling time adds the time for each swimmer, so it can exceed the ocean clock.

These are simple local rules. Which groups form, which lineages spread and whether cooperation pays off depend on the run. The simulation does not model conscious intent or deliberate deception.

## What makes this AI?

Imagine a glider sees food on the left and a hunter approaching from behind. It has to choose a turn and a swimming effort. A small neural network makes that choice 20 times per simulated second.

| Stage | What happens |
| --- | --- |
| Sense | Nine inputs describe food direction, proximity, escape direction, danger, energy, rhythmic drift, nearby peers, memory and home. |
| Decide | Five hidden neurons combine those signals. Each multiplies inputs by weights, adds a bias and applies tanh to keep the result between −1 and 1. |
| Act | Two outputs control turning and thrust. Speed and body size affect the resulting motion. |
| Survive | Swimming fast, seeing far and growing large cost energy. Crowded hunter populations spend extra energy competing. |
| Reproduce | At age five seconds or older, a swimmer with 106 energy can spend 55 to produce a child with 48 energy. |

A swimmer has **80 inherited numbers**. Its network has 50 parameters in the first layer and 12 in the second, plus 18 traits. At the default mutation setting, each number has a 12% chance of changing at birth. That averages 9.6 mutation attempts per child. Bounds and rounding can hide small changes. Set it to zero to see what selection alone can do.

The founders start with simple chase and escape reflexes. Each individual keeps its brain throughout its life. Evolution happens across generations as some families leave more surviving offspring. A trait can become common through luck too. Try several seeds before drawing conclusions.

## Planet experiments

- **Climate** changes every minute through spring, summer, autumn and winter. A day also lasts one minute. Low light reduces sight. The northern Arctic favours armour and the tropical south adds heat costs. The current slider changes the flow that carries swimmers.
- **Ice age** cuts seasonal food growth to 35% for 30 seconds. Click again to thaw.
- **Erupt vent** heats the orange crater for 14 seconds. Swimmers in the ring lose energy and remember the danger.
- **Extinction** gives each swimmer an independent 70% chance of dying. The confirmation step lets you cancel. Lost branches stay in the family tree until you start over or reload.

## An experiment you can reproduce

Seed 335 starts with 43 gliders and 9 hunters. The opening scene runs the first 30 seconds automatically. In this example the worlds split at exactly 30 seconds. A keeps 100% food growth and B gets 40%.

| Simulated time | A gliders / hunters | B gliders / hunters | A / B plankton |
| --- | --- | --- | --- |
| 30 s | 61 / 15 | 61 / 15 | 78 / 78 |
| 60 s | 71 / 12 | 29 / 11 | 57 / 55 |
| 90 s | 62 / 12 | 24 / 13 | 58 / 56 |
| 120 s | 66 / 9 | 32 / 3 | 48 / 37 |

At 60 seconds B has lost more than half its gliders, yet the two oceans still have almost the same number of hunters. By 120 seconds B has only three hunters. This is one outcome in a fictional model. The table comes from the script below. Running the experiment by hand or changing the seed can change the result.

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
- [lab.js](lab.js) renders the creator, the planet controls and a clickable family tree. It counts living descendants from youngest to oldest so each family only needs one pass.
- [ocean.test.js](ocean.test.js) checks inheritance, social signals, catch sharing, family records, geographic isolation, weather, predation and population accounting.

The ocean holds up to 170 swimmers and 240 plankton. Nearest-neighbor search scans the available targets each tick. A spatial grid would be the first change to try for a much larger world. Family records accumulate in memory for the current run. The two feeding roles are fixed and the energy rules are invented for this experiment.

Typography uses [Space Grotesk](fonts/OFL.txt). Built with AI coding assistance for [manatlangeh](https://github.com/manatlangeh).
