import fs from 'fs'
import path from 'path'

export function writeBetaTutorialMetadata(betaTutorial, outputPath) {
    if (!betaTutorial) return null
    fs.mkdirSync(path.dirname(outputPath), { recursive: true })
    fs.writeFileSync(outputPath, `${JSON.stringify(betaTutorial, null, 2)}\n`, 'utf-8')
    return outputPath
}
