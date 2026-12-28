# Outposts

A quick real-time conquest game for iPhone, played with one thumb. Works offline, no accounts, no ads.

- `src/rules.js`, `map.js`, `shapes.js`, `ai.js`, `match.js`: the game itself, without any drawing or browser code
- `src/render.js`, `input.js`, `main.js`, `save.js`: drawing, touch, screens and saving
- `src/config.js`: every number that affects balance
- `src/maps.js`: the real maps, made by `tools/build-maps.mjs` from public-domain borders

Run it: `npm start`, then open http://localhost:8080
Test it: `npm test`
Check balance: `npm run simulate`
After changing any file the game uses: `npm run stamp`, so phones pick up the new version.
