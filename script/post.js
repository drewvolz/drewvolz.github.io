const postsJsonPath = '../data/posts.json'
const postArticleSelector = '#post-article'
const postNotFoundSelector = '#post-not-found'

const postArticle = document.querySelector(postArticleSelector)
const postNotFound = document.querySelector(postNotFoundSelector)

function getPostIdFromUrl() {
    const params = new URLSearchParams(window.location.search)
    return params.get('post')
}

function formatDate(dateString) {
    // Parse as local date to avoid timezone shift (e.g., "2026-03-29" showing as Mar 28)
    const [year, month, day] = dateString.split('-').map(Number)
    const date = new Date(year, month - 1, day)
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    })
}

function updatePageTitle(title) {
    document.title = `${title} | Drew Volz`
}

function updateMetaDescription(description) {
    const meta = document.querySelector('meta[name="description"]')
    if (meta) {
        meta.setAttribute('content', description)
    }
}

function renderPost(post, allTags) {
    if (!postArticle) return

    // Update page metadata
    updatePageTitle(post.title)
    updateMetaDescription(post.excerpt)

    // Title
    const h1 = document.createElement('h1')
    h1.classList.add('post-title')
    h1.textContent = post.title

    // Meta section
    const metaDiv = document.createElement('div')
    metaDiv.classList.add('post-meta')

    const dateSpan = document.createElement('span')
    dateSpan.classList.add('post-date')
    const dateTime = document.createElement('time')
    dateTime.setAttribute('datetime', post.date)
    dateTime.textContent = formatDate(post.date)
    dateSpan.appendChild(dateTime)
    metaDiv.appendChild(dateSpan)

    if (post.tags && post.tags.length > 0) {
        const tagsDiv = document.createElement('div')
        tagsDiv.classList.add('post-tags')
        post.tags.forEach(tagId => {
            const tagInfo = allTags.find(t => t.id === tagId)
            const tagLink = document.createElement('a')
            tagLink.classList.add('post-tag')
            tagLink.href = `./?tag=${tagId}`
            tagLink.textContent = tagInfo ? tagInfo.label : tagId
            tagsDiv.appendChild(tagLink)
        })
        metaDiv.appendChild(tagsDiv)
    }

    // Content
    const contentDiv = document.createElement('div')
    contentDiv.classList.add('post-content')
    contentDiv.innerHTML = post.content

    postArticle.appendChild(h1)
    postArticle.appendChild(metaDiv)
    postArticle.appendChild(contentDiv)
}

function showNotFound() {
    if (postArticle) postArticle.style.display = 'none'
    if (postNotFound) postNotFound.style.display = 'block'
    updatePageTitle('Post Not Found')
}

window.addEventListener('message', function(e) {
    if (e.data && e.data.type === 'resize' && e.data.id) {
      const frame = document.getElementById(e.data.id)
      if (frame) frame.style.height = e.data.height + 'px'
    }
})

function fetchAndRenderPost() {
    const postId = getPostIdFromUrl()

    if (!postId) {
        showNotFound()
        return
    }

    fetch(postsJsonPath)
        .then(response => response.json())
        .then(data => {
            const posts = data.posts || []
            const tags = data.tags || []
            const post = posts.find(p => p.id === postId && p.published !== false)

            if (post) {
                renderPost(post, tags)
                if (window.arborium) {
                    window.arborium.highlightAll()
                }
            } else {
                showNotFound()
            }
        })
        .catch(error => {
            console.error('Error fetching post:', error)
            showNotFound()
        })
}

// Initialize
if (postArticle) {
    fetchAndRenderPost()
} else {
    console.log('Post article container not found')
}
