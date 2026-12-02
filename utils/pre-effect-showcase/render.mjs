#!/usr/bin/env node
import { createServer } from 'node:http'
import { createReadStream, existsSync, readdirSync } from 'node:fs'
import { readFile, realpath, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { dirname, extname, isAbsolute, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { setWebmDuration } from './webm-duration.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const usage = 'Usage: node utils/pre-effect-showcase/render.mjs <storyboard.json> [output.webm]'

if (!args[0] || args.includes('--help')) {
    console.log(`${usage}\nThe storyboard and its clips must be local files.`)
    process.exit(args.includes('--help') ? 0 : 2)
}

const storyboardPath = resolve(args[0])
const outputPath = resolve(args[1] ?? storyboardPath.replace(/\.json$/i, '.webm'))
if (extname(outputPath).toLowerCase() !== '.webm')
    throw new Error('Output must use the .webm extension.')
if (outputPath === storyboardPath) throw new Error('Output cannot overwrite the storyboard.')
const root = dirname(storyboardPath)
const storyboard = JSON.parse(await readFile(storyboardPath, 'utf8'))

const assertInside = (base, target, label) => {
    const rel = relative(base, target)
    if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
        throw new Error(`${label} must be inside the storyboard folder: ${target}`)
    }
}

if (!Array.isArray(storyboard.segments) || storyboard.segments.length === 0) {
    throw new Error('Storyboard must contain at least one segment.')
}
const transitionSeconds = storyboard.transitionSeconds ?? 0
if (!Number.isFinite(transitionSeconds) || transitionSeconds < 0 || transitionSeconds > 2) {
    throw new Error('transitionSeconds must be between 0 and 2.')
}
const clips = []
for (const [index, segment] of storyboard.segments.entries()) {
    if (typeof segment.clip !== 'string' || !segment.clip)
        throw new Error(`Segment ${index + 1} needs a clip path.`)
    const clipPath = resolve(root, segment.clip)
    assertInside(root, clipPath, `Segment ${index + 1} clip`)
    const clipStat = await stat(clipPath).catch(() => {
        throw new Error(`Clip not found: ${clipPath}`)
    })
    if (!clipStat.isFile()) throw new Error(`Clip is not a file: ${clipPath}`)
    const { start = 0, end, text = '', subtitle = '', position = 'bottom' } = segment
    if (!['top', 'bottom'].includes(position))
        throw new Error(`Segment ${index + 1} has an invalid title position.`)
    if (!Number.isFinite(start) || start < 0 || !Number.isFinite(end) || end <= start) {
        throw new Error(`Segment ${index + 1} needs start >= 0 and end > start.`)
    }
    clips.push({
        src: `/clip/${index}`,
        start,
        end,
        text: String(text),
        subtitle: String(subtitle),
        position,
    })
}
if (transitionSeconds && clips.some((clip) => clip.end - clip.start <= transitionSeconds)) {
    throw new Error('Each segment must be longer than transitionSeconds.')
}
const duration =
    clips.reduce((total, clip) => total + clip.end - clip.start, 0) -
    transitionSeconds * Math.max(0, clips.length - 1)
if (duration < 35 || duration > 120)
    throw new Error(`Rendered runtime must be 35–120 seconds (currently ${duration.toFixed(1)}s).`)

const clipRealPaths = await Promise.all(
    storyboard.segments.map(async (segment) => realpath(resolve(root, segment.clip))),
)
const rootReal = await realpath(root)
for (const path of clipRealPaths) assertInside(rootReal, path, 'Clip')
if (clipRealPaths.includes(outputPath))
    throw new Error('Output path cannot overwrite a source clip.')
const html = await readFile(resolve(here, 'compositor.html'))
const server = createServer(async (request, response) => {
    try {
        const url = new URL(request.url, 'http://127.0.0.1')
        if (url.pathname === '/') {
            response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
            response.end(html)
        } else if (url.pathname === '/storyboard') {
            response.writeHead(200, { 'content-type': 'application/json; charset=utf-8' })
            response.end(
                JSON.stringify({
                    width: 1280,
                    height: 720,
                    fps: 30,
                    transitionSeconds,
                    segments: clips,
                }),
            )
        } else if (url.pathname.startsWith('/clip/')) {
            const index = Number(url.pathname.slice(6))
            if (!Number.isInteger(index) || !clipRealPaths[index]) throw new Error('Unknown clip.')
            const path = clipRealPaths[index]
            const { size } = await stat(path)
            const contentType = extname(path).toLowerCase() === '.webm' ? 'video/webm' : 'video/mp4'
            const range = request.headers.range?.match(/^bytes=(\d*)-(\d*)$/)
            if (range) {
                const start = Number(range[1] || 0)
                const end = Math.min(Number(range[2] || size - 1), size - 1)
                if (start > end || start >= size) {
                    response.writeHead(416, { 'content-range': `bytes */${size}` }).end()
                    return
                }
                response.writeHead(206, {
                    'content-type': contentType,
                    'accept-ranges': 'bytes',
                    'content-range': `bytes ${start}-${end}/${size}`,
                    'content-length': end - start + 1,
                })
                createReadStream(path, { start, end }).pipe(response)
            } else {
                response.writeHead(200, {
                    'content-type': contentType,
                    'content-length': size,
                    'accept-ranges': 'bytes',
                })
                createReadStream(path).pipe(response)
            }
        } else {
            response.writeHead(404).end('Not found')
        }
    } catch (error) {
        response.writeHead(400).end(error.message)
    }
})

await new Promise((resolveListen) => server.listen(0, '127.0.0.1', resolveListen))
const { port } = server.address()
let browser
try {
    let installedBrowsers = []
    if (process.env.LOCALAPPDATA) {
        try {
            installedBrowsers = readdirSync(resolve(process.env.LOCALAPPDATA, 'ms-playwright'), {
                withFileTypes: true,
            })
                .filter((entry) => entry.isDirectory() && /^chromium-\d+$/.test(entry.name))
                .sort((a, b) => Number(b.name.slice(9)) - Number(a.name.slice(9)))
                .map((entry) =>
                    resolve(
                        process.env.LOCALAPPDATA,
                        'ms-playwright',
                        entry.name,
                        'chrome-win64',
                        'chrome.exe',
                    ),
                )
        } catch {
            // An explicit Playwright path can still be used if the standard cache is absent.
        }
    }
    try {
        browser = await chromium.launch({ channel: 'msedge', headless: true })
    } catch (edgeError) {
        const browserCandidates = [
            process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
            chromium.executablePath(),
            ...installedBrowsers,
            ...(process.env.PROGRAMFILES
                ? [resolve(process.env.PROGRAMFILES, 'Google/Chrome/Application/chrome.exe')]
                : []),
        ].filter(Boolean)
        const executablePath = browserCandidates.find((candidate) => existsSync(candidate))
        if (!executablePath)
            throw new Error(
                `Playwright Edge could not start, and no local Chrome executable was found: ${edgeError.message}`,
            )
        browser = await chromium.launch({ headless: true, executablePath })
    }
    const page = await browser.newPage({ acceptDownloads: true })
    page.on('console', (message) => {
        if (message.type() === 'error') console.error(`Browser: ${message.text()}`)
    })
    await page.goto(`http://127.0.0.1:${port}/`)
    const downloadPromise = page.waitForEvent('download', {
        timeout: Math.ceil((duration + 60) * 1000),
    })
    await page.evaluate(() => window.startRender())
    const download = await downloadPromise
    const rawPath = `${outputPath}.recording-tmp`
    const repairedPath = `${outputPath}.duration-tmp`
    try {
        await download.saveAs(rawPath)
        const recorded = await readFile(rawPath)
        await writeFile(repairedPath, setWebmDuration(recorded, duration))
        await rename(repairedPath, outputPath)
    } finally {
        await unlink(rawPath).catch(() => {})
        await unlink(repairedPath).catch(() => {})
    }
    console.log(`Rendered ${duration.toFixed(1)} seconds to ${outputPath}`)
} finally {
    await browser?.close()
    await new Promise((resolveClose) => server.close(resolveClose))
}
