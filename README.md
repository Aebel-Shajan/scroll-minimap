# Scroll Minimap

A Chrome extension that shows a bird's-eye minimap of the main scrollable area on any page.

**[Homepage and live demo](https://aebel-shajan.github.io/scroll-minimap/)**

![The minimap beside an article, with a blue box marking the visible part](store/screenshot-1-map.png)

- Click the map to jump, drag to scrub, or scroll the wheel over it.
- The tab on the map's edge tucks it away and brings it back. Your choice is remembered.
- The list button under that tab opens a clickable list of the page's headings and dividers, with your current section highlighted. In chats it lists each message by its first words.
- Headings are named on the map and dividers show as lines. Click a heading's name to jump to it.
- **Alt+M** shows or hides it on the current site.
- The toolbar popup sets on/off, width, side, and whether to fit the whole page.

It maps the largest scrollable area on screen, so it also works where an inner panel scrolls instead of the page. Everything is drawn locally; no page data leaves the browser.

## Install

1. Download the zip from the [latest release](https://github.com/Aebel-Shajan/scroll-minimap/releases/latest) and unzip it into a folder you will keep.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and pick that folder.
4. Reload any tabs that were already open.

To run from source, load the `extension` folder instead. There is no build step.

## Release a new version

1. Bump `version` in `extension/manifest.json` and push to `main`.
2. Either run the **Release** workflow from the Actions tab, or push a matching tag:

   ```sh
   git tag v1.0.1 && git push origin v1.0.1
   ```

The workflow zips the extension and publishes it on the Releases page. It fails if the tag and manifest version differ.

## Limits

- Very long pages slide past in the map, even with **Fit whole page** on.
- Chats and feeds that unload what is off screen stay on the map once you have scrolled past them, but parts you have never reached are blank.
- Iframes appear as grey boxes, and apps with custom scrolling (such as Google Docs) are unlikely to be detected.

## Homepage

`site/` is published to GitHub Pages whenever it or the extension changes. Its live demo runs the real scripts from `extension/`, which the workflow copies in.

The test cases on the homepage live in `site/cases.js`. Add an entry there to add a case.

## Chrome Web Store

`store/` holds the listing images and `listing.md`, the text to paste into the dashboard. To redraw the images after changing the extension, run `python store/source/render.py`.
