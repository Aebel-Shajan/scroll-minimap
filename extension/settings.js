// Shared by the content script and the popup.
const MINIMAP_DEFAULTS = {
  enabled: true,
  hiddenHosts: [],   // sites where the minimap is switched off
  width: 120,        // px
  side: 'right',     // 'right' | 'left'
  collapsed: false,  // tucked away at the edge, with only its button showing
  labels: true,      // name headings and mark dividers on the map
  fit: false,        // true: squeeze the whole page into view; false: slide, like VS Code
};
