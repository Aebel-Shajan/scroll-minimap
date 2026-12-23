// Shared by the content script and the popup.
const MINIMAP_DEFAULTS = {
  enabled: true,
  hiddenHosts: [],   // sites where the minimap is switched off
  width: 120,        // px
  side: 'right',     // 'right' | 'left'
  fit: false,        // true: squeeze the whole page into view; false: slide, like VS Code
};
