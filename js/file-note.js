/* file-note.js - shown when index.html is opened as a file. */
// Browsers block ES modules on file:// pages, so explain instead of showing a blank screen.
if (location.protocol === 'file:') {
  var b = document.getElementById('boot');
  b.hidden = false;
  b.textContent = 'Lanternfall needs a small local server. On Windows, double-click start.bat. Otherwise run "python serve.py" in this folder and open http://localhost:8137';
}
