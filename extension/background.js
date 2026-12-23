chrome.commands.onCommand.addListener((command, tab) => {
  if (command === 'toggle-site' && tab?.id) {
    // Rejects on pages with no content script (chrome://, Web Store); nothing to toggle there.
    chrome.tabs.sendMessage(tab.id, { type: 'toggle-site' }).catch(() => {});
  }
});
