/* ═══ Platform detection ═══ */
var IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform);
var MOD_KEY = IS_MAC ? '⌘' : 'Ctrl';
function modMatch(e) {
  return IS_MAC ? e.metaKey : e.ctrlKey;
}
