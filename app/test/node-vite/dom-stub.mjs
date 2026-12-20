// A do-nothing DOM for node (the game's drawing modules touch window / document at import time): every property is a
// callable that returns another such stub; numbers read as 0.
const stub = () => new Proxy(function () {}, {
  get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : k === 'length' ? 0 : k === Symbol.iterator ? function* () {} : stub()),
  apply: () => stub(), construct: () => stub(), has: () => false,
});
const w = stub();
for (const [k, v] of Object.entries({ window: w, document: stub(), localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }), innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1, addEventListener() {}, removeEventListener() {} }))
  if (!(k in globalThis)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
