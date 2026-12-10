# Views the turnaround does not contain

`ref/turnaround.png` has four panels: front, three-quarter, side, back.
The side panel is the character's right profile, facing left.
Crops stay inside each part's box. None of them reach the caption row (y ≥ 1360) or the bottom-right corner.

A face listed here has no source pixels. The pack does not store a crop for it, and no stand-in was painted.
The unlit mesh omits that quad. Nothing flat is drawn in its place.

## No top view

There is no top-down drawing. These tops are not in the atlas:

- `cap` top
- `visor` top
- `bunR` top
- `bunL` top
- `head` top
- `torso` top
- `belt` top
- `armR` top
- `armL` top
- `shorts` top
- `legR` top
- `legL` top
- `bootR` top
- `bootL` top
- `whistle` top

## No sole or bottom view

There is no view of the soles or of any underside:

- `cap` bottom
- `visor` bottom
- `bunR` bottom
- `bunL` bottom
- `head` bottom
- `torso` bottom
- `belt` bottom
- `armR` bottom
- `armL` bottom
- `shorts` bottom
- `legR` bottom
- `legL` bottom
- `bootR` bottom
- `bootL` bottom
- `whistle` bottom

## No back view

The back panel has no visor and no whistle. Those backs are not in the atlas:

- `visor` back
- `whistle` back

## Left side

The sheet has only the character's right profile. There is no left-side drawing.
Left faces (−x) reuse that right-profile crop through the face UV: the right face sets `flipX`, the left face does not.
That is the same crop, not a painted left side. Parts that share it: cap, visor, both buns, head, torso, belt, both arms, shorts, both legs, both boots, whistle.

The three-quarter panel is the compare reference. It is not a texture source.
