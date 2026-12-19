---
name: gemini-art
description: Make concept pictures and UI mockups with Gemini through the owner's Chrome (Claude in Chrome tools), download them and remove the watermark. Use for any reference image or mockup the owner wants to see before a brief.
---

# Gemini pictures (owner's rules)

- **Only through the owner's Chrome** (Claude in Chrome). Load the browser tools in ONE ToolSearch call. Open a NEW tab
  (`tabs_context_mcp` createIfEmpty, then navigate to https://gemini.google.com/app), one new chat per image, close ONLY
  your own tabs at the end. Extension not connected → stop and say so.
- **Ask:** upload ONE image as style reference (from the scratchpad or `docs/pictures/`; files outside allowed folders are
  rejected — copy into the scratchpad first) + ONE short Vietnamese sentence describing the picture. Let it choose the
  details; never stuff it with our architecture rules. The first characters typed right after clicking the box may drop:
  start the text with two spaces.
- Wait ~30–50 s (screenshot to check), click the image to open the viewer, menu ⋯ (top right) → "Tải xuống". The file lands
  in `~/Downloads/Gemini_Generated_Image_*.png` (take the newest). Navigate to a fresh chat before the next image.
- **Watermark: ALWAYS remove it** with the game repo's tool:
  `python3 /home/kiennd/Xhouse_proj/ZooOnline/scripts/art/gemini-unmark.py IN.png OUT.png` (prints the mark position).
- Gemini is not the UI judge: the main session judges pictures against the brief; show the owner one picture at a time.
- Approved pictures go to `docs/pictures/` and are referenced from the brief.
