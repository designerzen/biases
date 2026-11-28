import css from "./cognition.scss?inline"
import { registerBiases } from "./cognition.js"

export const EVENT_AVAILABLE = "on-ready"
export const EVENT_TRAIT = "on-trait"
export const EVENT_DESCRIPTION = "on-description"
export const formatName = name => name.toLowerCase().replace(/ /g, "_")
export const lookUp = page => fetch(`./data/${encodeURIComponent(formatName(page))}-clean.json`)

const TITLE = "Human Biases"
const TAGLINE = "Predictably peculiar behaviour"

// Readable, bookmarkable url segments. Groups are whole sentences so
// only their opening words are used.
const slugify = (name, words = Infinity) => name
  .toLowerCase()
  .replace(/&/g, " and ")
  .replace(/[^a-z0-9]+/g, " ")
  .trim()
  .split(" ")
  .slice(0, words)
  .join("-")
const slugAt = (name, depth) => slugify(name, depth === 1 ? 5 : Infinity)
const toHash = path => "#/" + path.map((name, index) => slugAt(name, index)).join("/")
const count = (node, depth) => depth ? node.children.reduce((total, child) => total + count(child, depth - 1), 0) : 1
const biases = quantity => `${quantity} ${quantity === 1 ? "bias" : "biases"}`

async function readArticle(name) {
  const response = await lookUp(name)
  if (!response.ok) throw new Error("Article unavailable")
  let data = await response.json()
  const parsed = new DOMParser().parseFromString(data.text, "text/html")
  const redirect = parsed.querySelector(".redirectText a[href]")
  if (redirect) {
    const title = decodeURIComponent(new URL(redirect.href).pathname.split("/wiki/")[1] || "")
    if (title && !title.includes("/")) {
      const destination = await fetch(`./data/${encodeURIComponent(title)}.json`)
      if (destination.ok) {
        const raw = await destination.json()
        if (raw.parse?.text?.["*"]) data = { title: raw.parse.title, text: raw.parse.text["*"] }
      }
    }
  }
  return data
}

const template = document.createElement("template")
template.innerHTML = `
<style>${css}</style>
<div class="human-biases text-css" data-view="chart">
  <section id="infographic">
    <header>
      <slot name="titles"></slot>
      <nav id="trail" aria-label="Breadcrumb"></nav>
      <h3 class="heading">${TITLE}</h3>
      <h4 class="subheading">${TAGLINE}</h4>
    </header>
    <svg id="biases" class="biases" width="860" height="860" aria-label="Cognitive biases. Select a category to explore, or a bias to read about it."></svg>
  </section>
  <div id="search" role="search">
    <button id="search-toggle" type="button" aria-label="Search biases" aria-expanded="false" aria-controls="search-panel" title="Search ( / )">
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>
    </button>
    <div id="search-panel" hidden>
      <input id="search-input" type="search" placeholder="Find a bias…" aria-label="Find a bias" autocomplete="off" spellcheck="false">
      <ol id="search-results"></ol>
    </div>
  </div>
  <article id="learn-more" class="information" aria-labelledby="article-title" hidden>
    <h2 id="article-title" tabindex="-1"></h2>
    <div id="article-body" aria-live="polite"></div>
    <footer>
      <a id="article-up" href="#/">← Back to the chart</a>
      <a id="wikipedia" target="_blank" rel="noopener noreferrer">Read on Wikipedia ↗</a>
    </footer>
  </article>
  <div id="errors" role="alert"></div>
</div>`

class Biases extends HTMLElement {
  constructor() {
    super()
    this.attachShadow({ mode: "open" }).append(template.content.cloneNode(true))
    this.$ = selector => this.shadowRoot.querySelector(selector)
    this.app = this.$(".human-biases")
    this.path = []
    this.trait = null
    this.requestId = 0
  }

  connectedCallback() {
    if (this.started) return
    this.started = true
    this.listeners = new AbortController()
    const signal = this.listeners.signal
    window.addEventListener("hashchange", () => this.route(), { signal })
    this.$("svg").addEventListener("mouseleave", () => this.describe(), { signal })
    // keep keyboard users in the chart as it redraws
    this.$("svg").addEventListener("keydown", () => this.keyboard = true, { capture: true, signal })
    this.$("svg").addEventListener("pointerdown", () => this.keyboard = false, { signal })
    this.$("#article-body").addEventListener("click", event => {
      const link = event.target.closest("a[href^='#']")
      if (!link) return
      event.preventDefault()
      this.shadowRoot.getElementById(decodeURIComponent(link.hash.slice(1)))?.scrollIntoView({ block: "start" })
    }, { signal })
    window.addEventListener("keydown", event => {
      const typing = event.composedPath()[0]?.matches?.("input, textarea, [contenteditable]")
      if (event.key === "Escape" && this.searching) this.toggleSearch(false)
      else if (event.key === "Escape" && this.location.length) this.go(this.location.slice(0, -1))
      else if (event.key === "/" && !typing) {
        event.preventDefault()
        this.toggleSearch(true)
      }
    }, { signal })
    window.addEventListener("pointerdown", event => {
      if (this.searching && !event.composedPath().includes(this.$("#search"))) this.toggleSearch(false, false)
    }, { signal })
    this.$("#search-toggle").addEventListener("click", () => this.toggleSearch(!this.searching), { signal })
    this.$("#search-input").addEventListener("input", () => this.search(), { signal })
    this.$("#search").addEventListener("keydown", event => {
      const links = [...this.shadowRoot.querySelectorAll("#search-results a")]
      const index = links.indexOf(this.shadowRoot.activeElement)
      if (event.key === "Enter" && index < 0 && links.length) links[0].click()
      else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault()
        const next = index + (event.key === "ArrowDown" ? 1 : -1)
        if (next < 0) this.$("#search-input").focus()
        else links[Math.min(next, links.length - 1)]?.focus()
      }
    }, { signal })
    this.$("#search-results").addEventListener("click", event => {
      if (event.target.closest("a")) this.toggleSearch(false, false)
    }, { signal })
    this.initialise()
  }

  disconnectedCallback() {
    this.listeners?.abort()
    this.requestId++
    this.started = false
    this.$("svg").replaceChildren()
  }

  emit(name, detail) {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }))
  }

  // everything currently shown: [category, group, bias]
  get location() {
    return this.trait ? [...this.path, this.trait] : this.path
  }

  async initialise() {
    const options = { angle: 265, showNumbers: this.hasAttribute("show-numbers") }
    for (const name of ["padding", "mouth", "angle", "saturation", "lightness"]) {
      if (this.hasAttribute(name) && Number.isFinite(Number(this.getAttribute(name)))) options[name] = Number(this.getAttribute(name))
    }
    this.infographic = registerBiases(this.$("svg"), "data/cognition.json", 3, options)
    try {
      await this.infographic.loadPromise
      this.infographic.setNavigationCallback(path => this.go(path))
      this.infographic.setTraitCallback(({ type, item }) => {
        if (type === "click") return this.go(item.ancestors().reverse().slice(1).map(node => node.data.name))
        this.describe(item.data.name, item.parent.data.name)
      })
      this.infographic.setDescriptionCallback(detail => {
        const { item } = detail
        if (item.depth === 2) this.describe(item.parent.data.name, item.data.name)
        else this.describe(item.data.name, `${biases(count(item.data, 2))} · select to explore`)
        this.emit(EVENT_DESCRIPTION, detail)
      })
      this.entries = this.infographic.getData().children.flatMap(category => category.children.flatMap(group =>
        group.children.map(bias => ({ name: bias.name, path: [category.name, group.name, bias.name] }))))
      this.route()
      this.emit(EVENT_AVAILABLE, options)
    } catch (error) {
      this.$("#errors").textContent = "The chart could not be loaded. Please refresh to try again."
      this.$("#errors").classList.add("visible")
    }
  }

  go(path) {
    const hash = path.length ? toHash(path) : "#/"
    if (location.hash !== hash) location.hash = hash
    else this.route()
  }

  // Turn the url hash back into names from the data, ignoring anything unknown
  resolve(hash) {
    const slugs = decodeURIComponent(hash.replace(/^#\/?/, "")).split("/").filter(Boolean)
    const names = []
    let node = this.infographic.getData()
    for (const [depth, slug] of slugs.entries()) {
      node = node.children?.find(child => slugAt(child.name, depth) === slug)
      if (!node) break
      names.push(node.name)
    }
    return names
  }

  route() {
    const data = this.infographic?.getData()
    if (!data) return
    const names = this.resolve(location.hash)
    const canonical = names.length ? toHash(names) : ""
    if (location.hash.length > 2 && location.hash !== canonical) {
      history.replaceState(history.state, "", canonical || location.pathname + location.search)
    }

    const path = names.slice(0, 2)
    const trait = names[2] || null
    if (JSON.stringify(path) !== JSON.stringify(this.infographic.getPath())) {
      this.infographic.navigate(path, false)
    }
    this.path = path
    this.trait = trait
    this.app.dataset.view = trait ? "bias" : "chart"
    this.$("#learn-more").hidden = !trait
    this.shadowRoot.querySelectorAll(".node.selected").forEach(node => node.classList.remove("selected"))
    if (trait) {
      const selected = [...this.shadowRoot.querySelectorAll(".node--leaf")].find(node => node.dataset.name === trait)
      selected?.classList.add("selected")
      this.loadArticle(trait)
    } else {
      this.requestId++
      if (this.keyboard) this.shadowRoot.querySelector(".node[tabindex]")?.focus({ preventScroll: true })
    }

    this.renderTrail()
    this.describe()
    document.title = names.length ? `${names.at(-1)} · ${TITLE}` : TITLE
    if (!trait) window.scrollTo({ top: 0 })
  }

  renderTrail() {
    const trail = this.$("#trail")
    const names = this.location
    trail.replaceChildren()
    if (!names.length) return
    const up = names.slice(0, -1)
    const back = document.createElement("a")
    back.className = "back"
    back.href = up.length ? toHash(up) : "#/"
    back.textContent = "← Back"
    back.title = `Back to ${up.at(-1) || "all biases"}`
    const crumbs = document.createElement("ol")
    ;["All biases", ...names].forEach((name, index) => {
      const item = document.createElement("li")
      const current = index === names.length
      const crumb = document.createElement(current ? "span" : "a")
      crumb.textContent = name
      crumb.title = name
      if (current) crumb.setAttribute("aria-current", "page")
      else crumb.href = index ? toHash(names.slice(0, index)) : "#/"
      item.append(crumb)
      crumbs.append(item)
    })
    trail.append(back, crumbs)
    this.$("#article-up").href = back.href
  }

  get searching() {
    return !this.$("#search-panel").hidden
  }

  toggleSearch(open, restoreFocus = true) {
    this.$("#search-panel").hidden = !open
    this.$("#search-toggle").setAttribute("aria-expanded", open)
    if (open) {
      this.$("#search-input").focus()
      this.$("#search-input").select()
    } else if (restoreFocus) this.$("#search-toggle").focus()
  }

  search() {
    const query = this.$("#search-input").value.trim().toLowerCase()
    const results = this.$("#search-results")
    results.replaceChildren()
    if (!query || !this.entries) return
    const matches = this.entries
      .filter(entry => entry.name.toLowerCase().includes(query))
      .sort((a, b) => a.name.toLowerCase().startsWith(query) ? (b.name.toLowerCase().startsWith(query) ? 0 : -1) : (b.name.toLowerCase().startsWith(query) ? 1 : 0))
      .slice(0, 12)
    for (const { name, path } of matches) {
      const item = document.createElement("li")
      const link = document.createElement("a")
      link.href = toHash(path)
      link.textContent = name
      const category = document.createElement("small")
      category.textContent = path[0]
      link.append(category)
      item.append(link)
      results.append(item)
    }
    if (!matches.length) {
      const item = document.createElement("li")
      item.className = "empty"
      item.textContent = "No biases match"
      results.append(item)
    }
  }

  // Headline for whatever is hovered, falling back to where we are
  describe(heading, subheading) {
    if (!heading) {
      const [category, group] = this.path
      if (this.trait) [heading, subheading] = [this.trait, group]
      else if (group) [heading, subheading] = [category, group]
      else if (category) [heading, subheading] = [category, biases(count(this.infographic.getData().children.find(item => item.name === category), 2))]
      else [heading, subheading] = [TITLE, TAGLINE]
    }
    this.$(".heading").textContent = heading
    this.$(".subheading").textContent = subheading
  }

  async loadArticle(name) {
    if (this.loadedTrait === name) return
    const id = ++this.requestId
    this.loadedTrait = null
    this.$("#article-title").textContent = name
    this.$("#wikipedia").href = `https://en.wikipedia.org/wiki/${encodeURIComponent(name.replace(/ /g, "_"))}`
    this.$("#article-body").textContent = "Loading…"
    this.$("#article-body").setAttribute("aria-busy", "true")
    this.$("#article-title").focus({ preventScroll: true })
    this.$("#learn-more").scrollIntoView({ block: "start" })
    try {
      const data = await readArticle(name)
      if (id !== this.requestId) return
      const content = new DOMParser().parseFromString(data.text, "text/html")
      content.querySelectorAll("script, style, iframe, object, embed, form").forEach(node => node.remove())
      for (const node of content.body.querySelectorAll("*")) {
        for (const attribute of [...node.attributes]) {
          if (attribute.name.startsWith("on")) node.removeAttribute(attribute.name)
        }
      }
      for (const link of content.querySelectorAll("a[href]")) {
        const href = link.getAttribute("href")
        if (href.startsWith("#")) continue
        const url = new URL(href, "https://en.wikipedia.org")
        if (!["https:", "http:"].includes(url.protocol)) { link.removeAttribute("href"); continue }
        if (["wikipedia.com", "www.wikipedia.com"].includes(url.hostname)) url.hostname = "en.wikipedia.org"
        link.href = url.href
        link.target = "_blank"
        link.rel = "noopener noreferrer"
      }
      this.$("#article-body").replaceChildren(...content.body.childNodes)
      this.loadedTrait = name
      this.emit(EVENT_TRAIT, { data, trait: name })
    } catch (error) {
      if (id !== this.requestId) return
      this.$("#article-body").textContent = "There is no local explanation for this bias yet. You can read about it on Wikipedia instead."
    } finally {
      if (id === this.requestId) this.$("#article-body").removeAttribute("aria-busy")
    }
  }
}

if (!customElements.get("human-biases")) customElements.define("human-biases", Biases)
