# Pocket ML Lab

## [EVOLV · A living ocean](EVOLV/)

[Play EVOLV](https://evolv-manatlangeh.wakingchalk64.chatgpt.site) · [How the swimmers evolve](EVOLV/README.md)

Design a swimmer, trace its family tree and watch its neural network respond to other creatures. Split the ocean to compare changing climates, volcanic eruptions and isolated populations.

[![EVOLV simulation](EVOLV/reef.jpg)](EVOLV/)

## [MarginLoop · Study notes and spaced recall](MarginLoop/)

[Try the browser demo](https://marginloop-manatlangeh.wakingchalk64.chatgpt.site) · [Interview walkthrough](MarginLoop/WALKTHROUGH.md)

Search course notes by meaning, check the original page and schedule flashcard reviews. Built with FastAPI, scikit-learn, SQLite and optional local Ollama generation. [See the screenshot and setup guide](MarginLoop/README.md).

## Browser demos

Two interactive machine learning projects in plain JavaScript. Open **index.html** in a modern browser. All computation runs locally. Inputs stay in memory and reset on reload.

## 01 · Ticket desk

Try “password reset”, then add “receipt” to Billing and type “receipt” into the message. The model rebuilds on every edit. Each team has a pooled training document. Multinomial naive Bayes uses equal priors, add-one smoothing and log scores normalized across teams. Unseen words are ignored. The tiny synthetic vocabulary is for experiments only. Percentages are uncalibrated.

## 02 · Color survey

Select a JPEG, WebP or PNG and change the cluster count. Each swatch shows a hex value and its approximate share of visible pixels. The canvas scales images to fit 240 × 200 pixels. K-means starts with the first visible pixel and adds farthest colors, then alternates assignment and averaging for up to 25 rounds. RGB distance can disagree with perceived similarity. Small details may disappear during resizing.

## Development

Run `node --test test.js` with Node 20 or newer. No packages are required. The algorithms live in models.js and the browser bindings in app.js.
