// The scripts of the songs: one file per song (its takes A, B share it), stage/data/song-scripts/<song>.json. A new one: the file and its line here. They are part of
// the page's build, not of music/songs/: the song library's server hands out a song's sound, info and score only.
import muddyBoots from '../../data/song-scripts/muddy-boots.json' with { type: 'json' };
import ahiru from '../../data/song-scripts/ahiru-no-koushin.json' with { type: 'json' };
import guluTang from '../../data/song-scripts/gulu-gulu-tang.json' with { type: 'json' };
import laVache from '../../data/song-scripts/la-vache-a-mon-chapeau.json' with { type: 'json' };
import nugaMeogeosseo from '../../data/song-scripts/nuga-meogeosseo.json' with { type: 'json' };
import dayDiThoi from '../../data/song-scripts/o-o-o-day-di-thoi.json' with { type: 'json' };
import pioPio from '../../data/song-scripts/pio-pio-a-bailar.json' with { type: 'json' };

export const SCRIPTS = [muddyBoots, ahiru, guluTang, laVache, nugaMeogeosseo, dayDiThoi, pioPio];
