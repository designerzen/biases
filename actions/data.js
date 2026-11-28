// Repair the offline article cache. Never save API errors or redirect stubs.
const fs = require('node:fs/promises')
const path = require('node:path')
const aliases = require('./article-aliases.json')
const roots = ['source', 'source21'].map(dir => path.resolve(__dirname, '..', dir, 'data'))
const formatName = name => name.toLowerCase().replace(/ /g, '_')
const articlePath = (root, name) => path.join(root, `${formatName(name)}-clean.json`)
const usable = data => typeof data?.text === 'string' && data.text.trim() && !/class="[^"]*redirectText/.test(data.text) && !data.error
const read = async file => {
  try { return JSON.parse(await fs.readFile(file, 'utf8')) }
  catch (error) { if (error.code === 'ENOENT') return null; throw error }
}
const leafNames = node => node.children ? node.children.flatMap(leafNames) : [node.name]
const pause = ms => new Promise(resolve => setTimeout(resolve, ms))
const downloads = new Map()
const absoluteLinks = text => text.replace(/\b(href|src)="([^"]+)"/g, (match, attribute, value) => {
  if (value.startsWith('#')) return match
  return `${attribute}="${new URL(value, 'https://en.wikipedia.org').href}"`
})

async function download(title) {
  if (downloads.has(title)) return downloads.get(title)
  const url = new URL('https://en.wikipedia.org/w/api.php')
  url.search = new URLSearchParams({ action: 'parse', format: 'json', page: title, redirects: '1', prop: 'text|revid' })
  for (let attempt = 0; attempt < 4; attempt++) {
    await pause(1200)
    const response = await fetch(url, { headers: { 'User-Agent': 'CognitionBiases/0.9 (https://github.com/designerzen/biases)' } })
    if (response.status === 429 || response.status === 503) {
      await pause(15000)
      continue
    }
    if (!response.ok) throw new Error(`${title}: HTTP ${response.status}`)
    const data = await response.json()
    if (data.error) throw new Error(`${title}: ${data.error.code}`)
    const article = { title: data.parse.title, revision: data.parse.revid, text: absoluteLinks(data.parse.text['*']) }
    if (!usable(article)) throw new Error(`${title}: empty article or unresolved redirect`)
    downloads.set(title, article)
    return article
  }
  throw new Error(`${title}: Wikipedia rate limit; try again later`)
}

async function main() {
  const check = process.argv.includes('--check')
  const refresh = process.argv.includes('--refresh')
  let failures = 0
  for (const root of roots) {
    const names = [...new Set(leafNames(await read(path.join(root, 'cognition.json'))))]
    let repaired = 0
    for (const name of names) {
      const file = articlePath(root, name)
      const existing = await read(file)
      if (usable(existing) && !refresh) continue
      if (check) { console.error(`${path.basename(path.dirname(root))}: unavailable article: ${name}`); failures++; continue }
      try {
        const alias = aliases[name]
        // Keep chart labels and filenames stable even when Wikipedia moves a page.
        const title = typeof alias === 'string' ? alias : alias?.page || name
        const article = { ...await download(title) }
        article.source = `https://en.wikipedia.org/wiki/${encodeURIComponent(article.title.replace(/ /g, '_'))}`
        if (alias?.note) article.text = `<p><strong>${name}:</strong> ${alias.note}</p>\n${article.text}`
        await fs.writeFile(file, JSON.stringify(article))
        console.log(`${name} -> ${article.title}`)
        repaired++
      } catch (error) { console.error(error.message); failures++ }
    }
    console.log(`${path.basename(path.dirname(root))}: checked ${names.length} biases, repaired ${repaired}`)
  }
  if (failures) process.exitCode = 1
}

main().catch(error => { console.error(error); process.exitCode = 1 })
