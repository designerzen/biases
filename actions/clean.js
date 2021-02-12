// Copy all local data files into the destination folders
const fs = require('fs')
const url = require('url')
const path = require('path')

// ditch first two stupid bits
const args = process.argv.slice(2)

if (args[0] === "--dest")
{
    const dir = path.join( __dirname, args[1] )

    if (fs.existsSync(dir)) 
    {
        console.log("deleting", dir)
        // delete directory recursively
        fs.rmdir(dir, { recursive: true }, (err) => {
            
            if (err) {
                throw err
            }

            console.log(`${dir} deleted`)
        })
    }else{
        // nothing to delete!
        console.log( `${dir} already clean`)
    }
        
}

