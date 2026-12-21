const postsJsonPath = '/data/posts.json'
const postsListSelector = '#posts-list'
const tagFiltersSelector = '#tag-filters'
const searchInputSelector = '#search-input'
const noResultsSelector = '#no-results'

const postsList = document.querySelector(postsListSelector)
const tagFiltersContainer = document.querySelector(tagFiltersSelector)
const searchInput = document.querySelector(searchInputSelector)
const noResultsEl = document.querySelector(noResultsSelector)

let allPosts = []
let allTags = []
let activeTag = 'all'
let searchQuery = ''

function formatDate(dateString) {
    // Parse as local date to avoid timezone shift (e.g., "2026-03-29" showing as Mar 28)
    const [year, month, day] = dateString.split('-').map(Number)
    const date = new Date(year, month - 1, day)
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    })
}

// Year first with a two-digit day (e.g., "2026 Mar 09") so dates line up in a column
function formatListDate(dateString) {
    const [year, month, day] = dateString.split('-')
    const monthName = new Date(year, month - 1, day).toLocaleDateString('en-US', { month: 'short' })
    return `${year} ${monthName} ${day}`
}

function createPostCardHTML(post) {
    const article = document.createElement('article')
    article.classList.add('post-card')
    article.dataset.postId = post.id

    // Meta section (date + tags)
    const metaDiv = document.createElement('div')
    metaDiv.classList.add('post-card-meta')

    const dateSpan = document.createElement('span')
    dateSpan.classList.add('post-card-date')
    const dateTime = document.createElement('time')
    dateTime.setAttribute('datetime', post.date)
    dateTime.textContent = formatDate(post.date)
    dateSpan.appendChild(dateTime)
    metaDiv.appendChild(dateSpan)

    if (post.tags && post.tags.length > 0) {
        const tagsDiv = document.createElement('div')
        tagsDiv.classList.add('post-card-tags')
        post.tags.forEach(tagId => {
            const tagInfo = allTags.find(t => t.id === tagId)
            const tagSpan = document.createElement('span')
            tagSpan.classList.add('post-tag')
            tagSpan.textContent = tagInfo ? tagInfo.label : tagId
            tagsDiv.appendChild(tagSpan)
        })
        metaDiv.appendChild(tagsDiv)
    }

    // Title
    const h2 = document.createElement('h2')
    h2.classList.add('post-card-title')
    const titleLink = document.createElement('a')
    titleLink.href = `/posts/${post.id}/`
    titleLink.textContent = post.title
    h2.appendChild(titleLink)

    // Excerpt
    const excerpt = document.createElement('p')
    excerpt.classList.add('post-card-excerpt')
    excerpt.textContent = post.excerpt

    article.appendChild(metaDiv)
    article.appendChild(h2)
    article.appendChild(excerpt)

    return article
}

function createPostListItem(post) {
    const item = document.createElement('li')

    const date = document.createElement('time')
    date.setAttribute('datetime', post.date)
    date.textContent = formatListDate(post.date)

    const link = document.createElement('a')
    link.href = `/posts/${post.id}/`
    link.textContent = post.title

    item.append(date, link)

    return item
}

function renderTagFilters() {
    if (!tagFiltersContainer) return

    tagFiltersContainer.innerHTML = ''

    // All button
    const allButton = document.createElement('button')
    allButton.classList.add('tag-filter')
    if (activeTag === 'all') allButton.classList.add('active')
    allButton.dataset.tag = 'all'
    allButton.textContent = 'All'
    allButton.addEventListener('click', () => filterByTag('all'))
    tagFiltersContainer.appendChild(allButton)

    // Tag buttons
    allTags.forEach(tag => {
        const button = document.createElement('button')
        button.classList.add('tag-filter')
        if (activeTag === tag.id) button.classList.add('active')
        button.dataset.tag = tag.id
        button.textContent = tag.label
        button.addEventListener('click', () => filterByTag(tag.id))
        tagFiltersContainer.appendChild(button)
    })
}

function filterByTag(tagId) {
    activeTag = tagId
    renderTagFilters()
    renderPosts()
}

function filterPosts() {
    let filtered = allPosts.filter(post => post.published !== false)

    // Filter by tag
    if (activeTag !== 'all') {
        filtered = filtered.filter(post => post.tags && post.tags.includes(activeTag))
    }

    // Filter by search
    if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase()
        filtered = filtered.filter(post => {
            const titleMatch = post.title.toLowerCase().includes(query)
            const excerptMatch = post.excerpt.toLowerCase().includes(query)
            return titleMatch || excerptMatch
        })
    }

    // Sort by date (newest first)
    filtered.sort((a, b) => new Date(b.date) - new Date(a.date))

    return filtered
}

function renderPosts() {
    if (!postsList) return

    postsList.innerHTML = ''
    const filtered = filterPosts()

    if (filtered.length === 0) {
        if (noResultsEl) noResultsEl.style.display = 'block'
    } else {
        if (noResultsEl) noResultsEl.style.display = 'none'
        filtered.forEach(post => {
            // The homepage lists titles in a <ul>; the posts page shows full cards
            const isTitleList = postsList.tagName === 'UL'
            postsList.appendChild(isTitleList ? createPostListItem(post) : createPostCardHTML(post))
        })
    }
}

function initializeSearch() {
    if (!searchInput) return

    let debounceTimer
    searchInput.addEventListener('input', (e) => {
        clearTimeout(debounceTimer)
        debounceTimer = setTimeout(() => {
            searchQuery = e.target.value
            renderPosts()
        }, 200)
    })
}

function fetchPosts() {
    fetch(postsJsonPath)
        .then(response => response.json())
        .then(data => {
            allPosts = data.posts || []
            allTags = data.tags || []
            // Post pages link their tags here as ?tag=<id>
            const tagFromUrl = new URLSearchParams(window.location.search).get('tag')
            if (allTags.some(t => t.id === tagFromUrl)) activeTag = tagFromUrl
            renderTagFilters()
            renderPosts()
        })
        .catch(error => {
            console.error('Error fetching posts:', error)
            if (postsList) {
                postsList.innerHTML = '<p>Unable to load posts.</p>'
            }
        })
}

if (postsList) {
    initializeSearch()
    fetchPosts()
} else {
    console.log('Posts list container not found')
}
