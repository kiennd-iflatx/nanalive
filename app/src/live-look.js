/**
 * The live's falling weather, its numbers in one place (video look only: the picture is watched scaled down and compressed,
 * often on a phone, so a thing that falls has a size in PICTURE PIXELS at 2560x1440, whatever the super-sampling is).
 *
 * LIVE_SNOW  the game's flakes made bigger and more (./zoo-world.js; the game's own numbers: rules.json sky.snow, 2.4-3.6 px / 150-220):
 *            px: flake size by day; screen: flakes per screen by day; night*K: how the night scales that back.
 * LIVE_RAIN  the live's own rain (./live-rain.js; the game's is 1 px lines: invisible here):
 */
export const LIVE_SNOW = { minPx: 6, maxPx: 10, screen: 900, dayOpacityK: 1.12, colour: '#f8fbff', nightSizeK: 0.55, nightCountK: 0.2 };

export const LIVE_RAIN = {
  // three showers of world-space drops: right before the lens (a close shot on the porch), round the lens, over the yard behind.
  // n: drops at full intensity (a storm: x stormN); box: the shower's size (m), ahead: its middle in front of the lens (m);
  // near / far: the depths (m) where a drop fades in / out; widthM: its width in metres, held between minPx and maxPx
  layers: [
    { n: 460, box: 11, height: 8, ahead: 5, near: [1.3, 2.4], far: [6.5, 9], widthM: 0.011, minPx: 4, maxPx: 7, alpha: 0.7 },
    { n: 760, box: 20, height: 14, ahead: 9, near: [1.6, 3.2], far: [15, 19], widthM: 0.012, minPx: 4, maxPx: 7, alpha: 0.72 },
    { n: 4200, box: 68, height: 26, ahead: 32, near: [13, 18], far: [64, 78], widthM: 0.012, minPx: 3.4, maxPx: 5, alpha: 0.6 },
  ],
  lenM: 0.62, minLenPx: 26, maxLenPx: 190, // a streak's length (m; px of 1440)
  fall: 11, slant: 0.1, windSlant: 0.22, stormSlant: 0.16, // m/s down; sideways per metre down: always, + full wind, + storm
  lightN: 0.45, lightAlpha: 0.72, // light rain (intensity -> 0): the share of the drops and of their opacity
  stormN: 1.9,
  day: '#f3f8ff', night: '#a9bfe2', nightAlpha: 0.8,
  splash: { max: 420, life: 0.34, sizeM: 0.17, minPx: 13, maxPx: 52, far: 34, share: [0.4, 0.8, 0.35], alpha: 0.7 }, // share: of each layer's landings
  ring: { max: 260, life: 1.1, sizeM: 0.4, far: 55, share: 0.3, perSec: 90, alpha: 0.62 }, // rings on the stream and the pond (share: of the drops that fall on it; perSec: over the water in sight)
};
