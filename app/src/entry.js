// The page's entry: the old world (./main.js, the game's homestead and character) by default; ?stage=v2 the new stage
// (./main-v2.js: the new Nana in her new home, ../../stage). The stream switches with one line (its page URL).
const v2 = new URLSearchParams(location.search).get('stage') === 'v2';
if (v2) await import('./main-v2.js');
else await import('./main.js');
