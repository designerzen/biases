// This is just a simple data layer that uses interactions to do stuff with the web omponent
import {
	EVENT_AVAILABLE, EVENT_TRAIT, EVENT_DESCRIPTION,
	formatName, lookUp
} from "./component"
 
const findChildren = (parent,output = []) => {
    if (parent.children) 
    {
        for (let k in parent.children)
        {
            output = output.concat( findChildren( parent.children[k], output) )
        }
        return output
    }else{
        // this is what we want
        return [parent.name]
    }
}
const diagram = document.getElementById('biases')

diagram.addEventListener( EVENT_AVAILABLE, (event)=>{
	console.log('PWA:GET IT D! EVENT_AVAILABLE')
})

diagram.addEventListener( EVENT_TRAIT, (event)=>{
	console.log('PWA:GET IT D! EVENT_TRAIT')
})

diagram.addEventListener( EVENT_DESCRIPTION, (event)=>{
	console.log('PWA:GET IT D! EVENT_DESCRIPTION')
})

// monitor for screen shaking to bring it back to level 1
console.log(diagram, 'Boom')


// install to device
const install = (progressCallback) => {

	// all files are set to cache once loaded once
	// so to download all files, simply download all files

	// load the main data json file
	const DATA = './data/cognition.json'

	try{
		// load and parse the json file...
		const response = await fetch(DATA)
		
		// extract children
		const json = response.json
		const children = findChildren(json)
		const quantity = children.length

		// loop through children and download
		for (let k in children)
		{
			const child = children[k]

			progressCallback(k/quantity)

			// then pause
			// await new Promise(resolve => setTimeout(resolve, timeBetween))

			// find all children at the ends?
			// await lookUp(page)
		}
	}catch(error){
		// bummer
	}
	
	
}

install( (progress) => {

	console.log( "Installing", progress + "%" )
})


if ("serviceWorker" in navigator) 
{
  navigator.serviceWorker
	.register("./service-worker.js")
	.then(serviceWorker => {
	  
	  if(serviceWorker.installing) 
	  {
		console.log('Service worker installing');
	  } else if(serviceWorker.waiting) {
		console.log('Service worker installed');
	  } else if(serviceWorker.active) {
		console.log('Service worker active');
	  }else{
		console.log("Service Worker registered: ", serviceWorker)
	  }
	  
	})
	.catch(error => {
	  console.error("Error registering the Service Worker: ", error)
	})
}