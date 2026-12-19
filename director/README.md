# director

The film camera, copied from the game's live view and freed from game imports: core.js/shots.js/frame.js are pure (no THREE, no DOM); film/ is the look (three.js, GL + WebGPU passes). The app passes its frame hook and sets the hour.
