// These two lines are parcel specific :(
import css from "url:./cognition.scss"
// import CSS from "./cognition.scss"
//const css = 'cognition.css'
// console.log({css})

export const EVENT_AVAILABLE = 'on-ready'
export const EVENT_TRAIT = 'on-trait'
export const EVENT_DESCRIPTION = 'on-description'

// Actual component starts here
import { registerBiases } from "./cognition.js"
// import { registerBiases } from "./es5/cognition.js"

const STYLE = `<style>
@import "${css}";
:host{
    
}
</style>`

const HTML =`
    ${STYLE}
<div class="human-biases">
    <header>
        <slot name="titles"></slot>
        <h3 class="heading">Human Biases</h3>
        <h4 class="subheading">Predicatable Peculiar Behaviour</h4>
    </header>
    
    <svg id="biases" class="biases" width="860" height="860"></svg>

    <section class="information">

    </section>

    <div id="errors"></div>

    <form class="controls">
        <fieldset class="zoom">
            <legend>Control Zoom</legend>
            <button type="button" data-var="size" data-value="0.01">Zoom in</button>
            <button type="button" data-var="size" data-value="-0.01">Zoom Out</button>
            <select>
                <option data-var="size" value="0.1">100%</option>
                <option data-var="size" value="0.15">150%</option>
                <option data-var="size" value="0.2">200%</option>
                <option data-var="size" value="0.25">250%</option>
                <option data-var="size" value="0.3">300%</option>
                <option data-var="size" value="0.4">400%</option>
                <option data-var="size" value="0.5">500%</option>
                <option data-var="size" value="0.6">600%</option>
                <option data-var="size" value="0.7">700%</option>
                <option data-var="size" value="0.8">800%</option>
                <option data-var="size" value="0.9">900%</option>
            </select>
        </fieldset>
        <fieldset class="rotate">
            <legend>Rotate</legend>
            <button type="button" data-var="rotation" data-value="0">00</button>
            <button type="button" data-var="rotation" data-value="90">90</button>
            <button type="button" data-var="rotation" data-value="180">180</button>
            <button type="button" data-var="rotation" data-value="270">270</button>
        </fieldset>
    </form>
</div>`

const pasteSVG = (svg, targetCanvas) => {
    
    const serializer = new XMLSerializer()
    const svgXML = serializer.serializeToString(svg)
    const ctx = targetCanvas.getContext('2d')
    const img = new Image()
    
    return new Promise( (resolve,reject)=>{

        img.onload = () => {
            // after this, Canvas’ origin-clean is DIRTY
            ctx.drawImage(img, 0, 0)
            resolve(img)
        }
        img.onerror = error => reject(error)
        
        // http://en.wikipedia.org/wiki/SVG#Native_support
        // https://developer.mozilla.org/en/DOM/window.btoa
        img.src = "data:image/svg+xml;base64," + btoa(svgXML)
    })
   
}

const template = document.createElement('template')
template.className = "human-biases"
template.innerHTML = HTML

export const formatName = name => name.toLowerCase().replace( / /g,"_")

// This just gets the data from wiki and presents it on screen
// To look things up on wiki we neeed to borrow their API...
export const lookUp = async (page) =>{
    return await fetch(`./data/${formatName(page)}-clean.json`)
}


// const lookUp = async (page) =>{

//     const headers = new Headers()
//     headers.append('Content-Type', 'application/json');
//     headers.append('Accept', 'application/json');
//     headers.append('Access-Control-Allow-Origin', 'http://localhost:3000')
//     headers.append('Access-Control-Allow-Credentials', 'true')
    
//     return await fetch(`https://en.wikipedia.org/w/api.php?action=parse&format=json&page=${page}`, {
//         //mode: 'no-cors',
//         //credentials: 'include',
//         method: 'GET',
//         headers: headers
//     })
// }

class Biases extends HTMLElement {

    constructor() {

      super()

      const domain = this.attachShadow({ 'mode': 'open' });

      // stick the template onto the page
      this.dom = domain.appendChild(template.content.cloneNode(true))
      
      this.root = template // domain.querySelector('.human-biases')
      this.svg = domain.querySelector('svg')
      this.app = domain.querySelector('.human-biases')
      
      // we either want to use CSS for the text or SVG but not both
      // SVG text is cool as it always scales proportionatly where as
      // CSS text always stays the same size and can be controlled better
      this.header = domain.querySelector('header')
      this.information = domain.querySelector('section')
      this.errors = domain.getElementById('errors')
    
      const doms = domain.getElementById('biases')
        
        const selects = domain.querySelectorAll('select')
        for (let s in selects)
        {
            if (selects.hasOwnProperty(s))
            {
                const select = selects[s]
                console.error(select,"select", select.selectedIndex, select.options, select.options[select.selectedIndex])
                //select.onselect = event => {}

                const onSelect = event=>{
                    const zoom = parseFloat(event.target.value)
                    this.app.style.setProperty('--size', zoom)
                    console.log( "select", zoom, select.selectedIndex , select.options)
                }
                
                select.addEventListener("select",onSelect )
                select.addEventListener("change",onSelect )      
            }
        }
        
      const buttons = domain.querySelectorAll('button')
      for (let b in buttons)
      {
          if (buttons.hasOwnProperty(b))
          {
            const button = buttons[b]
            button.onclick = event => {
                
                const value = parseFloat(button.getAttribute("data-value"))
                
                switch(button.getAttribute("data-var"))
                {
                    case "size":
                        const zoom = parseFloat( getComputedStyle(this.svg,null).getPropertyValue('--size') )
                        this.app.style.setProperty('--size', zoom + value )
                        console.log("Changing zoom by",{zoom, value})
                        break

                    case "rotation":
                        //const rotation = parseFloat( getComputedStyle(this.svg,null).getPropertyValue('--rotation') )
                        //this.app.style.setProperty('--rotation', value )
                        this.infographic.revolve(value)
                        break
                }
                event.preventDefault()
            }
          }
           
      } 

      //console.error( "this", this, {buttons, domain, svg:this.svg } )
    }

    // LifeCycle
    connectedCallback() {
        
        this.initialise()

        // now draw the thing!
        //this.render()
    }

    // disconnectedCallback: Invoked each time the custom element is disconnected from the document's DOM.
    // adoptedCallback: Invoked each time the custom element is moved to a new document.
    // attributeChangedCallback: Invoked each time one of the custom element's attributes is added, removed, or changed. Which attributes to notice change for is specified in a static get observedAttributes method
    attributeChangedCallback(attributes){

        // OK, so the outer page has changed it's markup and one of the 
        // attributes has changed. 
        // Here we update which node to start from set by parent
        // If it updates here, we need to tell the D£ thing to update to a node
        console.error("attributeChangedCallback",attributes)
        
        // now draw the thing!
        this.render()
    }

    dispatchEvent(name, detail){
        //this.root
        this.shadowRoot.dispatchEvent(new CustomEvent(name, {
            bubbles: true,
            // Events only cross shadow DOM boundaries if their composed flag is set to true.
            composed: true,
            detail: detail
        }))
    }

    initialise(){

        const svgTextMode = this.hasAttribute('text')
        
        // // general spacing
        // padding : 30,
        // bubbleRadius : 8,
        // // Realtime options
        // // Pacman mouth size
        // mouth:30,
        // // timings
        // duration : {
        //     lines:15,
        //     circles:500,
        //     nodes:400
        // },
        // delay : {
        //     lines:5,
        //     circles:30,
        //     nodes:50
        // },
        // textBoxWidth : 60,
        // textBoxHeight : 200

        const options = {
            // Angle of the entry point
            angle : 265
        }

        // hide / show the SVG titles...
        if (!svgTextMode)
        {
            // doesnt scale heading text
            this.root.classList.add("text-css")
        } else{
            this.root.classList.add("text-svg")
        }

        // if an attribute was set on the custom attribute...
        if (this.hasAttribute('show-controls'))
        {
            // allow zoom to be shown...
        } 

        if (this.hasAttribute('show-numbers'))
        {
            options.showNumbers = !!this.hasAttribute('show-numbers')
        } 

        if (this.hasAttribute('zoom'))
        {
            // allow zoom to be shown
            // set zoom (zoom is entirely this component!)
            this.svg.style.setProperty( '--size', parseFloat(this.getAttribute('zoom')) )
        } 

        const findFieldAndAdd = (attribute, fallback) => {
            if (this.hasAttribute(attribute))
            {
                options[attribute] = parseFloat( this.getAttribute(attribute) )
            }else if (fallback){
                options[attribute] = fallback
            }
        }
           
        findFieldAndAdd('padding')
        findFieldAndAdd('mouth')
        findFieldAndAdd('angle')
        findFieldAndAdd('saturation')
        findFieldAndAdd('lightness')

        // set node level (less than 3 requires extra conf)
        const level = this.hasAttribute('level') ? this.hasAttribute('level') : 3
       
        // some dom elements... check to see if the element has not been outslotted??
        const h1 = this.header.querySelector('h3')
        const h2 = this.header.querySelector('h4')

        // initialise
        this.infographic = registerBiases( this.svg, "data/cognition.json", level, options )
        //this.infographic = window.BIASES( this.svg, "data/cognition.json", level, options )

        this.infographic.loadPromise.then( result => {
            
            //loaded json successfully and app is now active!
            console.error("loadPromise resolved!", result)
                
            // now we can access some of the callbacks...
            this.infographic.setTraitCallback( async (o) => {
                const item = o.item
                const trait = item.data.name
                const description = item.parent.data.name
                const depth = item.depth

                // if we are in CSS text mode... update the DOM
                if (!svgTextMode)
                {
                    h1.innerHTML = description
                    h2.innerHTML = trait
                }
                
                //if (type === 'click')
                try {
                    const wikiResponse = await lookUp( trait )
                    console.error("WIKI",wikiResponse)
                    
                    if (wikiResponse.status !== 200) 
                    {
                        throw Error('Looks like there was a problem. Status Code: ' + wikiResponse.status)
                    }
                
                    // Examine the text in the response
                    const data = await wikiResponse.json()
                    //const data = json.parse
                
                    const title = data.title 
                    const html = data.text 
                    
                    // anchors wont work...
                    this.information.innerHTML = html

                   // console.log( title, {html, data})
                        
                    // why you no worky?
                    this.dispatchEvent(EVENT_TRAIT,o)
                
                } catch (error) {
                    console.log("Wiki fetch failed", error)
                }
                
                //console.log("onTrait", {trait, description, depth, o} )
            })
            
            this.infographic.setDescriptionCallback( o => {
                const {type, item} = o
                const description = item.data.name
                const depth = item.depth
                if (!svgTextMode)
                {
                    h1.innerHTML = description
                    //h2.innerHTML = trait
                }
                //console.log("onDescription", {item, description, depth })
                this.dispatchEvent(EVENT_DESCRIPTION,o)
            })

            // Completed load (return options set from attributes)
            this.dispatchEvent(EVENT_AVAILABLE, options)

        }).catch( error =>{ 

            console.error("Cannot continue", error) 
            // display error message...
            this.errors.classList.toggle( "visible", true )
            this.errors.innerHTML = `Cannot continue as the data file couldn't be found<br>${error}`
        })

    }

    render(){
        
        // if an attribute was set on the custom attribute...
        if (this.hasAttribute('show-controls'))
        {
            // allow zoom to be shown...
        } 
        if (this.hasAttribute('zoom'))
        {
            // allow zoom to be shown...
        } 
        if (this.hasAttribute('rotation'))
        {
            // allow zoom to be shown...

        } 
        if (this.hasAttribute('level'))
        {
            // set node level (less than 3 requires extra conf)
            // set config directly onto graphic...
            this.infographic.level = this.getAttribute('level')
        } 
   
        // svg = .innerHTML
        // canvas = new Canvas(sizes from svg?)
        // pasteSVG( svg, canvas ).then( img => { show on screen! } )
    }

  }
   
  window.customElements.define('human-biases', Biases)