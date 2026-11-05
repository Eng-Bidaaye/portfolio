// Applies the saved theme before first paint (no flash). Storage may be unavailable.
try {
  var t = localStorage.getItem("bid-theme");
  if (t === "dark" || (!t && window.matchMedia("(prefers-color-scheme: dark)").matches)) document.documentElement.classList.add("dark");
} catch {
  // Storage is blocked (private mode, site settings): keep the default light theme.
}
