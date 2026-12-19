# stage/assets

- `ual/UAL1_Standard.glb`: Quaternius Universal Animation Library, free Standard version, CC0 (see `ual/SOURCE.md`,
  `ual/License.txt`). 19 of its 43 clips are loaded onto Nana by `src/nana/ual.js` (names `ual_*`).
- Other motion files: `.glb` with Mixamo, Unreal (UAL) or VRM bone names load with `loadMotionLibrary` (src/nana/retarget.js).
  Add one line per file here: source, licence.

The other 84 motions are hand-made in code (`src/nana/clips.js`), written for this project: no outside source.
