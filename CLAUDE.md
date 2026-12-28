# Outposts

Personal side project. Keep it separate from the owner's other work.

## Standing rule: hard parts
Before starting a part that is hard to get right (for example the computer players' decision-making,
the fight math, or saving a match mid-game), stop and tell the user in one line, so they can raise
the effort level for that part. Wait for their go-ahead.

When a hard part is done, stop again and tell them in one line which effort level the rest of the
work needs (usually Medium), so they can lower it before you go on.

## Talking to the user
They are not very technical: plain words, numbered steps.

## Working on the code
- Rules, map and computer players stay free of browser and drawing code.
- After changing any served file run `npm run stamp`, then `npm test`.
- Bump `STATE_VERSION` in `src/rules.js` when the shape of a saved match changes.
