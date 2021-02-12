// Copy all local data files into the destination folders
const fs = require('fs')
const url = require('url')
const path = require('path')

const { COPYFILE_EXCL } = fs.constants
// fetch argument for where to deploy to

// Copy all files from the source/data folder with a json 

// fs.copyFileSync('source.txt', 'destination.txt')
// fs.copyFileSync('source.txt', 'destination.txt', COPYFILE_EXCL)

const DIR_SOURCE = './source/'
// directory path
const DIR_DATA = 'data'

const dataDir = path.join( DIR_SOURCE, DIR_DATA )

// ditch first two stupid bits
const args = process.argv.slice(2)

// default destination
let destinationDir = "dist"

if (args[0] === "--dest")
{
    destinationDir = path.join( __dirname, args[1] )
}

// console.log("args", args, destinationDir)

// first create the directory for output if it doesn't exist
const createDir = dir => {
        
    if (!fs.existsSync(dir)) 
    {
        fs.mkdirSync(dir)
        console.log(`Directory ${dir} created.`)
    } else {
        console.log(`Directory ${dir} already exists.`)
    }
}


createDir(destinationDir)

/*
// now copy the benchod css. parcel you suck sometimes.
const file = "cognition.css"
const filePath = path.resolve( DIR_SOURCE , file )
const dest = path.join(destinationDir,file) 

console.log("copying "+filePath+" to "+ dest)

fs.copyFileSync(filePath,dest)

*/


// create the data folder too
destinationDir = path.join( destinationDir, DIR_DATA )

createDir(destinationDir)


// list all files in the directory
try {

    const files = fs.readdirSync(dataDir)

    console.log(`Copying ${files.length} Data files from `, dataDir )

    // files object contains all files names
    // log them on console
    files.forEach(file => {

        const ext = path.extname( file )
        const filePath = path.resolve( "./" , dataDir, file )

        switch (ext)
        {
            case ".json":
                //console.log("Copying data", ext, file)
                fs.copyFileSync(filePath, `${destinationDir}/${file}`)
                break
            default:
                console.log("Ignoring", ext, file)
        }
        
    })

} catch (err) {

    console.log(err)
}
