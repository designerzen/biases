import css from "./cognition.scss?inline"
import { registerBiases } from "./cognition.js"

export const EVENT_AVAILABLE = "on-ready"
export const EVENT_TRAIT = "on-trait"
export const EVENT_DESCRIPTION = "on-description"
export const formatName = name => name.toLowerCase().replace(/ /g, "_")
export const lookUp = page => fetch(`./data/${encodeURIComponent(formatName(page))}-clean.json`)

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
<div class="human-biases text-css">
  <nav class="navigation" aria-label="Chart navigation">
    <button id="back" type="button" disabled>← Back</button>
    <button id="overview" type="button">All biases</button>
    <span id="location" role="status">All biases</span>
  </nav>
  <div class="explorer">
    <section id="infographic" aria-label="Interactive bias chart">
      <svg id="biases" class="biases" width="860" height="860" aria-label="Cognitive biases. Select a category to explore, or a bias to read more."></svg>
    </section>
    <aside class="sidebar" aria-label="Explore cognitive biases">
      <header>
        <slot name="titles"></slot>
        <p class="eyebrow">A map of the mind</p>
        <h3 class="heading">Human Biases</h3>
        <h4 class="subheading">Predictably peculiar behaviour</h4>
        <p class="hint">Select an outer circle to explore a category. Select a bias to read its explanation.</p>
      </header>
      <div class="search">
        <label for="search">Find a bias</label>
        <input id="search" type="search" placeholder="Try confirmation or memory…" autocomplete="off" aria-controls="results">
        <p id="search-status" class="hint" role="status"></p>
        <ul id="results" aria-label="Search results" hidden></ul>
      </div>
      <div id="categories" aria-label="Categories"></div>
      <button id="read-more" type="button" hidden>Read explanation →</button>
      <div class="controls" role="group" aria-label="Chart zoom">
        <button id="zoom-out" type="button" aria-label="Zoom out" disabled>−</button>
        <output id="zoom-level" aria-live="polite">100%</output>
        <button id="zoom-in" type="button" aria-label="Zoom in">+</button>
        <button id="zoom-reset" type="button">Reset view</button>
      </div>
      <p class="hint">Tab to explore · Enter to select · Esc to go back</p>
    </aside>
  </div>
  <section id="learn-more" class="information" aria-labelledby="article-title" hidden>
    <div class="article-navigation">
      <button id="article-back" type="button">← Back to chart</button>
      <a id="wikipedia" target="_blank" rel="noopener noreferrer">Read on Wikipedia ↗</a>
    </div>
    <p class="eyebrow">Understand the bias</p>
    <h2 id="article-title" tabindex="-1"></h2>
    <div id="article-body" aria-live="polite"></div>
    <button id="article-bottom-back" type="button">← Back to chart</button>
  </section>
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
    this.zoom = 1
    this.historyIndex = 0
    this.historyKey = `biases-${Math.random().toString(36).slice(2)}`
    this.requestId = 0
    this.onPopState = event => {
      const state = event.state?.[this.historyKey]
      if (state) this.restore(state)
    }
  }

  connectedCallback() {
    if (this.started) return
    this.started = true
    this.listeners = new AbortController()
    const listen = (selector, type, callback) => this.$(selector).addEventListener(type, callback, { signal: this.listeners.signal })
    listen("#back", "click", () => this.goBack())
    listen("#overview", "click", () => this.selectPath([]))
    for (const id of ["#article-back", "#article-bottom-back"]) listen(id, "click", () => this.goBack())
    listen("#read-more", "click", () => this.openTrait(this.selectedTrait))
    listen("#search", "input", () => this.search())
    listen("#zoom-in", "click", () => this.setZoom(this.zoom + 0.25))
    listen("#zoom-out", "click", () => this.setZoom(this.zoom - 0.25))
    listen("#zoom-reset", "click", () => this.setZoom(1))
    listen("#article-body", "click", event => {
      const link = event.target.closest("a[href^='#']")
      if (!link) return
      event.preventDefault()
      const target = this.shadowRoot.getElementById(decodeURIComponent(link.hash.slice(1)))
      target?.scrollIntoView({ block: "start" })
    })
    this.shadowRoot.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        if (this.trait) this.goBack()
        else if (this.$("#search").value) {
          this.$("#search").value = ""
          this.search()
          this.$("#search").focus()
        } else this.goBack()
      }
    }, { signal: this.listeners.signal })
    window.addEventListener("popstate", this.onPopState, { signal: this.listeners.signal })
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

  async initialise() {
    const options = { angle: 265, showNumbers: this.hasAttribute("show-numbers") }
    for (const name of ["padding", "mouth", "angle", "saturation", "lightness"]) {
      if (this.hasAttribute(name) && Number.isFinite(Number(this.getAttribute(name)))) options[name] = Number(this.getAttribute(name))
    }
    this.infographic = registerBiases(this.$("svg"), "data/cognition.json", 3, options)
    this.$("#search").disabled = true
    try {
      await this.infographic.loadPromise
      this.entries = []
      for (const category of this.infographic.getData().children) {
        const button = document.createElement("button")
        button.type = "button"
        button.textContent = category.name
        button.addEventListener("click", () => this.selectPath([category.name]))
        this.$("#categories").append(button)
        for (const group of category.children) {
          for (const bias of group.children) this.entries.push({ name: bias.name, path: [category.name, group.name] })
        }
      }
      this.infographic.setNavigationCallback(path => this.selectPath(path, false))
      this.infographic.setTraitCallback(({ type, item }) => {
        this.selectedTrait = item.data.name
        this.$(".sidebar .heading").textContent = item.data.name
        this.$(".sidebar .subheading").textContent = item.parent.data.name
        this.$("#read-more").hidden = false
        if (type === "click") this.openTrait(item.data.name)
      })
      this.infographic.setDescriptionCallback(detail => {
        this.$(".sidebar .heading").textContent = detail.item.data.name
        this.$(".sidebar .subheading").textContent = "Select to explore this branch"
        this.$("#read-more").hidden = true
        this.emit(EVENT_DESCRIPTION, detail)
      })
      this.$("#search").disabled = false
      this.writeHistory(false)
      this.emit(EVENT_AVAILABLE, options)
    } catch (error) {
      this.$("#errors").textContent = "The chart could not be loaded. Please refresh to try again."
      this.$("#errors").classList.add("visible")
    }
  }

  writeHistory(push = true) {
    const state = { path: [...this.path], trait: this.trait, index: this.historyIndex }
    const method = push ? "pushState" : "replaceState"
    history[method]({ ...history.state, [this.historyKey]: state }, "")
  }

  save() {
    this.historyIndex++
    this.writeHistory()
    this.updateNavigation()
  }

  restore(state) {
    this.historyIndex = state.index
    this.path = [...state.path]
    this.infographic.navigate(this.path, false)
    this.trait = state.trait
    this.updateNavigation()
    if (this.trait) this.loadArticle(this.trait)
    else this.showChart()
  }

  goBack() {
    if (this.historyIndex > 0) history.back()
    else if (this.trait) { this.trait = null; this.showChart(); this.updateNavigation() }
    else if (this.path.length) this.selectPath(this.path.slice(0, -1))
  }

  selectPath(path, draw = true) {
    if (!this.infographic?.getData()) return
    if (!this.trait && JSON.stringify(this.path) === JSON.stringify(path)) return
    this.path = [...path]
    this.trait = null
    if (draw) this.infographic.navigate(path, false)
    this.showChart()
    this.save()
  }

  updateNavigation() {
    this.$("#back").disabled = this.historyIndex === 0 && !this.path.length && !this.trait
    const location = this.$("#location")
    location.replaceChildren()
    const crumbs = ["All biases", ...this.path]
    crumbs.forEach((name, index) => {
      if (index) location.append(document.createTextNode(" / "))
      const button = document.createElement("button")
      button.type = "button"
      button.textContent = name
      button.addEventListener("click", () => this.selectPath(this.path.slice(0, index)))
      if (index === crumbs.length - 1 && !this.trait) button.setAttribute("aria-current", "page")
      location.append(button)
    })
    if (this.trait) location.append(document.createTextNode(` / ${this.trait}`))
    this.$(".sidebar .heading").textContent = this.trait || this.path.at(-1) || "Human Biases"
    this.$(".sidebar .subheading").textContent = this.path.length ? "Select a bias to read its explanation" : "Predictably peculiar behaviour"
    this.$("#read-more").hidden = true
  }

  showChart() {
    this.requestId++
    this.$("#learn-more").hidden = true
    this.app.classList.remove("reading")
    const equivalentNode = [...this.shadowRoot.querySelectorAll(".node[aria-label]")].find(node => node.getAttribute("aria-label") === this.returnFocusLabel)
    const focus = this.returnFocus?.isConnected ? this.returnFocus : equivalentNode || this.$("#overview")
    focus.focus({ preventScroll: true })
    this.$("#infographic").scrollIntoView({ block: "start" })
  }

  openTrait(name) {
    if (!name) return
    if (this.trait === name) return
    this.returnFocus = this.shadowRoot.activeElement
    this.returnFocusLabel = this.returnFocus?.getAttribute("aria-label")
    this.trait = name
    this.save()
    this.loadArticle(name)
  }

  async loadArticle(name) {
    const id = ++this.requestId
    this.app.classList.add("reading")
    this.$("#learn-more").hidden = false
    this.$("#article-title").textContent = name
    this.$("#wikipedia").href = `https://en.wikipedia.org/wiki/${encodeURIComponent(name.replace(/ /g, "_"))}`
    this.$("#article-body").textContent = "Loading explanation…"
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
      this.emit(EVENT_TRAIT, { data, trait: name })
    } catch (error) {
      if (id !== this.requestId) return
      this.$("#article-body").textContent = "A local explanation is unavailable for this bias. You can read the article on Wikipedia using the link above."
    } finally {
      if (id === this.requestId) this.$("#article-body").removeAttribute("aria-busy")
    }
  }

  search() {
    const query = this.$("#search").value.trim().toLowerCase()
    const matches = query ? (this.entries || []).filter(item => item.name.toLowerCase().includes(query)) : []
    const results = this.$("#results")
    results.replaceChildren()
    results.hidden = !query
    this.$("#search-status").textContent = query ? `${matches.length} ${matches.length === 1 ? "bias" : "biases"} found` : ""
    for (const entry of matches) {
      const item = document.createElement("li")
      const button = document.createElement("button")
      button.type = "button"
      button.textContent = entry.name
      button.addEventListener("click", () => this.openTrait(entry.name))
      item.append(button)
      results.append(item)
    }
    if (query && !matches.length) results.textContent = "No matches. Try a shorter name."
  }

  setZoom(value) {
    this.zoom = Math.min(3, Math.max(1, value))
    this.app.style.setProperty("--zoom", this.zoom)
    this.$("#zoom-level").textContent = `${Math.round(this.zoom * 100)}%`
    this.$("#zoom-out").disabled = this.zoom === 1
    this.$("#zoom-in").disabled = this.zoom === 3
  }
}

if (!customElements.get("human-biases")) customElements.define("human-biases", Biases)
