# Chrome Web Store listing

Copy these into the developer dashboard.

## Store listing

**Name:** Scroll Minimap

**Summary** (comes from `manifest.json`): A bird's-eye map of any page, down the side. Click or drag to get around, and jump to any heading or chat message.

**Category:** Productivity, or the closest match

**Language:** English (UK)

**Description:**

> Long page? See all of it at once.
>
> Scroll Minimap draws a small, live map of the page down the side of your window. A blue box marks the part you're looking at.
>
> GET AROUND
> • Click anywhere on the map to go there, or drag to move through the page
> • Open the list to jump to any heading
> • In chats, find the messages you have loaded by their first words
>
> KEEP IT OUT OF THE WAY
> • Tuck the map away with one click and bring it back when you need it
> • Press Alt+M to hide it on a site
> • Choose the side, the width and whether headings are named
>
> WORKS WITH HOW PAGES ARE BUILT
> • Maps the panel that scrolls, even when the page itself doesn't
> • Matches the page's background, light or dark
> • Remembers parts of long chats and feeds that unload after you scroll past
>
> PRIVATE
> The map is drawn on your computer. No accounts, ads or tracking. The code is open: https://github.com/Aebel-Shajan/scroll-minimap
>
> GOOD TO KNOW
> • Parts of a feed or chat you haven't scrolled to yet are blank on the map
> • Embedded frames show as grey boxes
> • Apps with their own scrolling, such as Google Docs, probably won't get a map
> • Chrome doesn't let extensions run on its own pages or on the Web Store

**Images:**

| Field | File |
| --- | --- |
| Screenshots, in order | `screenshot-1-map.png` to `screenshot-5-panels.png` |
| Small promo tile | `promo-small.png` |
| Marquee promo tile | `promo-marquee.png` |

The store icon is inside the extension zip already.

**Homepage:** https://aebel-shajan.github.io/scroll-minimap/

**Support:** https://github.com/Aebel-Shajan/scroll-minimap/issues

## Privacy

**Single purpose:** Shows a small map of the current page that people can use to see where they are and move around it.

**Why `storage`:** Saves the person's settings: map width, side, whether it is tucked away, and the sites where they turned it off.

**Why it runs on all sites:** The map can be used on any page with something to scroll. The extension has to read a page's layout, text and images to draw the map of it. This happens on the person's computer, and page content is not saved or sent.

**Remote code:** No. All code is in the package.

**Privacy policy:** https://aebel-shajan.github.io/scroll-minimap/privacy.html

**Data use:** You certify this section yourself, so read the store's definitions first. The facts: page content is read on the device to draw the map and is never sent to the developer or anyone else. Settings, including the names of sites where the map is turned off, are kept in Chrome's synced storage.
