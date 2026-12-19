# stage

Nana + her home, as a library for the live app. Brief: `../docs/NANA-V2-DEV.md`. Delivery notes:
`../docs/NANA-CHARACTER-NOP.md` (part A, the character). Part B (the cottage) comes as its own task.

```
npm install
npm test                     # node tests (no GPU): motions, blends, act map, walking, retarget, UAL, IK, stage
npm run build                # vite build of the lab page
npm run dev                  # http://127.0.0.1:5201/character-lab.html
node scripts/snap.js clips   # contact sheet drawn on the CPU (rough check, no GPU): turn | faces | clips | ual | all | a,b,c  (--ual: load UAL)
```

- `src/index.js` `createStage(canvasOrRenderer, { home, timeOfDay })` (§4 of the brief)
- `src/nana/` the character: `rig.js` bones, `look.js` boxes and colours, `faces.js`, `props.js`, `clips.js` motions,
  `animator.js` blending, `model.js` mesh, `nana.js` the controller, `retarget.js` + `ual.js` outside motion libraries (UAL, CC0), `ik.js` hands that reach (`nana.reach`)
- `src/act-map.js` the brain's act names -> motions (`nana.actor.act(name)`)
- `character-lab.html` + `src/lab/` the lab page; `?sheet=turn|faces|clips|all` draws a contact sheet
