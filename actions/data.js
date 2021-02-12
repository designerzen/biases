// Download data from wiki and save json files locally
const fs = require('fs')
const url = require('url')
const http = require('http')
const https = require('https')

const dataDir = "./source/data/"
const dataFile = `${dataDir}cognition.json`

const WIKI_BASE_URL = "https://wikipedia.com"

const timeBetween = 8000

const formatName = name => name.toLowerCase().replace( / /g,"_")
const destinationPath = (page, format="json") => `${dataDir}${page}.${format}`

const downloadFromWiki = async (page, format="json") => {
    
    const url = `https://en.wikipedia.org/w/api.php?action=parse&format=${format}&page=${page}`
    const filePath = destinationPath(page, format)
    
    return new Promise((resolve, reject) => {

        console.log("Fetching data from ", url)
        const file = fs.createWriteStream(filePath)
        const info = {}
        const request = https.get(url, response => {

            if (response.statusCode !== 200) 
            {
                reject(new Error(`Failed to get '${url}' (${response.statusCode})`));
                return
            }

            // check to see if the data exists within

            info.url = url
            info.mime = response.headers['content-type']
            info.size = response.headers['content-length']
            
            console.log("loaded response from wiki", {file})
            response.pipe(file)
        })
        
        // The destination stream is ended by the time it's called
        file.on('finish', () => resolve(info))

        request.on('error', err => fs.unlink(filePath, () => reject(err)) )
        file.on('error', err => fs.unlink(filePath, () => reject(err)))

        request.end()
    })
}

// pass this a data node
// and it will call itself as many times as needed
// so as to find all end children
const findChildren = (parent,output) => {
    //console.log("finding children", kids)
    if (parent.children) 
    {
        output = output || []
        for (k in parent.children)
        {
            output = output.concat( findChildren( parent.children[k], output) )
        }
        //console.log("organised children : dug",output) 
        return output
    }else{
        // this is what we want
        //console.log("> found children",parent.name) 
        return [parent.name]
    }
}


// <div class=\"redirectMsg\"><p>Redirect to:</p><ul class=\"redirectText\"><li><a href=\"/wiki/Stereotype\" title=\"Stereotype\">Stereotype</a></li></ul></div>
// const reg = new RegExp( '<ul class=\\"redirectText\\">.*[href=\"(.*?)\"].*<\/ul>' )
const regex = new RegExp( '<ul class=\\"redirectText\\">.*href=\\"(.*)\\".*<\/ul>', 'ig' )
const locateRedirection = data => {

    // <li><a href=\"/wiki/Stereotype\" title=\"Stereotype\">Stereotype</a></li>
    const redirectMessage = data.indexOf("redirectText")
    // console.error("REG", regex.exec(data))
    const redirectionElement =  data.match( /<ul class=\\"redirectText\\">.*href=\\"(.*)\\".*<\/ul>/gi)
    const matches = redirectionElement[0].match( /href=\\"(.*?)\\"/gi )
    if (matches && matches.length)
    {
        return matches[0].slice(13, -2)
    }
    //console.error("REGX", url, redirectionElement, matches )
    
    // data is a raw text file...
    return redirectMessage + '-unknown'
}

const isolateTraits = data => {
    const hobs = findChildren(data, [])
    const traits = [...new Set(hobs)]
    return traits
}

const downloadTraits = async ( data, overwrite=false ) => {

    // drill down deeeeeep into the json and fetch all children
    // this array will more than likely contain duplicates so remove them...
    const traits = isolateTraits(data)
    const quantity = traits.length

    // console.error( traits )
    for ( let t in traits )
    {
        const trait = traits[t]
        let page = formatName(trait) 
        let filePath = destinationPath(page)
                
        let exists = false

        // check to see if it exists...
        try {
            await fs.promises.access(filePath)
            exists = true

        } catch (error) {
            // The check failed
        }
    

        if (exists && !overwrite)
        {
            const file = fs.readFileSync(filePath, 'utf8')
            // File exists so skip this file and show message
            console.error("SKIPPING : File already exists", filePath)
            // load it and test for redirect...
              // check to see if it is a redirect
            if (file.indexOf("redirectMsg") > -1) 
            {
                // figure it out...
                page = locateRedirection(file)
                //result = await downloadFromWiki( page )
                console.log("downloadTraits:: Found redirection : ", page )
            }else{
                //console.error( "downloadTraits:: ", `${t}/${quantity}`, trait )
                // skip
                continue
            }
            
        }else if (exists && overwrite){
            // overwrite
            console.error("Overwriting : ", filePath)
        }else{
            console.log("File not found so download fresh", filePath )
        }

        // download unless already there...
        let result = await downloadFromWiki( page )

        // check to see if
      
        
        //console.error( result, `now waiting ${timeBetween} ms` )
        // now wait for a timer to finish
        await new Promise(resolve => setTimeout(resolve, timeBetween))
    }
}


// TODO: Clean data files...
// once downloaded, the data files contain way more data than we need
// and as we are only really displaying a summary with links back we can customise
// the data so that it respects the data ownership, whilst not fattening the app

const clean = async (data, format="json") => {

    const traits = isolateTraits(data)
    const quantity = traits.length
    for ( let t in traits )
    {
        const trait = formatName( traits[t] )
        const filePath = `${dataDir}${trait}.${format}`
        const destinationPath = `${dataDir}${trait}-clean.${format}`
    
        // trait discovered!
        // first thing load all names from the json data file...
        const file = fs.readFileSync(filePath, 'utf8')

        // parse it if it loaded in if not panic...
        if (!file)
        {
            // skip file
            console.error("Bad file",file)
            continue
        }

        const redirectMessage = file.indexOf("redirectMsg")
        if (redirectMessage > -1) 
        {
            // <div class=\"redirectMsg\"><p>Redirect to:</p><ul class=\"redirectText\"><li><a href=\"/wiki/Stereotype\" title=\"Stereotype\">Stereotype</a></li></ul></div>
            console.error("REDIRECT LOCATED!",redirectMessage)
            // redownload from new part???
        }

        let fileData = JSON.parse(file)

        // a way to check to see if there is an error...
        const hasError = fileData.error

        if (hasError)
        {

        }else{
            // all good
            
            // now do our stripping...

            // find the data node 
            const title = fileData.parse.title
            const revision = fileData.parse.revid
        
            let text = fileData.parse.text['*']

            // check to see if this has a redirect... 
            // class="redirectMsg"


            // Rewrite all relative links with absolute ones
            text = text.replace( /href="\//g ,`href="${WIKI_BASE_URL}/`)
            // Remove all html comments (redundant)
            text = text.replace( /<!--[\s\S]*?-->/g ,``)

        
            // remove all the weird bits

            // add a link to the bottom to the source material
            console.log(title, t, trait, "clean" )

            const output = {
                title,
                revision,
                text
            }
            
            // and now save over
            fs.writeFileSync(destinationPath, JSON.stringify(output), 'utf8')
        }
    }
    // now repeat?
}

const doStuff = async () => {

    // first thing load all names from the json data file...
    const raw = fs.readFileSync(dataFile, 'utf8')
   

    const json = JSON.parse(raw)
    
    // then download the files as JSON
    await downloadTraits(json)

    // clean them up and add references to source materials
    //const files = await clean(json)    

    // now see what files we created and print out them as a list
    fs.readdir(dataDir, (err, files) => {

        if (error) {
            throw error
        }
    
        // files object contains all files names
        // log them on console
        files.forEach(file => {
            // check to see if this has the suffix...
            console.log(file)
        })

        // now save this list of files
    })


    // fin.
    console.log("Done!")
}

doStuff()
