// Sets the theme before first paint to avoid a flash. A separate file, because the content
// security policy in _headers allows no inline scripts.
try {
  var choice = localStorage.getItem('theme')
  var dark = choice === 'dark' || (choice !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
} catch (error) {}
