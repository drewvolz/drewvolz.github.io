// Post content is rendered into the page at build time (script/build-posts.mjs).
// Embedded iframes post their content height so the frame can grow to fit.
window.addEventListener('message', function(e) {
    if (e.data && e.data.type === 'resize' && e.data.id) {
      const frame = document.getElementById(e.data.id)
      if (frame) frame.style.height = e.data.height + 'px'
    }
})
