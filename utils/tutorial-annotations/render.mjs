#!/usr/bin/env node

// Reproducible, non-destructive callouts on actual Foundry screenshots.
import { readFile, mkdir } from 'node:fs/promises'
import { dirname, extname, resolve } from 'node:path'
import { chromium } from '@playwright/test'

const usage = `Usage: node utils/tutorial-annotations/render.mjs <manifest.json> [--check|--describe]

Paths in the manifest are relative to the repository root (the current directory).
Without an option, create annotated PNG files without modifying their raw inputs.
--check     Validate the manifest and input files without launching a browser.
--describe  Print the numbered explanations for use in the tutorial text.
Set PLAYWRIGHT_CHROMIUM_CHANNEL to choose a locally installed Chromium browser.`

const [argument, option] = process.argv.slice(2)
if (!argument || argument === '--help' || argument === '-h') {
    console.log(usage)
    process.exit(argument ? 0 : 1)
}
if (option && !['--check', '--describe'].includes(option))
    throw new Error(`Unknown option: ${option}`)

const document = JSON.parse(await readFile(resolve(argument), 'utf8'))
if (!Array.isArray(document.images) || !document.images.length)
    throw new Error('The manifest must contain a non-empty images array.')

const files = new Set()
const inputFiles = new Set()
for (const image of document.images) {
    if (typeof image.input !== 'string' || typeof image.output !== 'string')
        throw new Error('Every image needs an input and output path.')
    const input = resolve(image.input)
    const output = resolve(image.output)
    if (input.toLowerCase() === output.toLowerCase())
        throw new Error(`Raw input and output must differ: ${image.input}`)
    inputFiles.add(input.toLowerCase())
    if (extname(output).toLowerCase() !== '.png') throw new Error('Output must be PNG.')
    if (files.has(output.toLowerCase())) throw new Error(`Duplicate output: ${image.output}`)
    files.add(output.toLowerCase())
    if (!Array.isArray(image.callouts) || !image.callouts.length)
        throw new Error(`No callouts for ${image.input}`)
    const numbers = new Set()
    for (const item of image.callouts) {
        if (!Number.isInteger(item.number) || item.number < 1 || numbers.has(item.number))
            throw new Error(`Invalid or duplicate number in ${image.input}`)
        numbers.add(item.number)
        if (typeof item.text !== 'string' || !item.text.trim())
            throw new Error(`Missing written explanation for callout ${item.number}`)
        const { box, badge, arrow } = item
        if (
            !box ||
            !badge ||
            ![box.x, box.y, box.width, box.height, badge.x, badge.y].every(Number.isFinite)
        )
            throw new Error(`Invalid box or badge coordinates for ${item.number}`)
        if (box.x < 0 || box.y < 0 || box.width <= 0 || box.height <= 0)
            throw new Error(`Invalid box dimensions for ${item.number}`)
        if (arrow && ![arrow.x, arrow.y].every(Number.isFinite))
            throw new Error(`Invalid arrow endpoint for ${item.number}`)
    }
    if (option !== '--describe') await readFile(input)
}
for (const output of files) {
    if (inputFiles.has(output)) throw new Error('An output would overwrite a raw input screenshot.')
}

if (option === '--describe') {
    for (const image of document.images) {
        console.log(`\n${image.output}`)
        for (const item of image.callouts) console.log(`${item.number}. ${item.text}`)
    }
    process.exit(0)
}
if (option === '--check') {
    console.log(`Validated ${document.images.length} screenshot(s); no files changed.`)
    process.exit(0)
}

const channel =
    process.env.PLAYWRIGHT_CHROMIUM_CHANNEL || (process.platform === 'win32' ? 'msedge' : 'chrome')
const browser = await chromium.launch({ channel, headless: true })
try {
    for (const image of document.images) {
        const input = await readFile(resolve(image.input))
        const type =
            extname(image.input).toLowerCase() === '.jpg' ||
            extname(image.input).toLowerCase() === '.jpeg'
                ? 'image/jpeg'
                : 'image/png'
        const page = await browser.newPage({ deviceScaleFactor: 1 })
        await page.setContent(
            '<html><head><style>html,body{margin:0;padding:0;background:transparent;overflow:hidden} img,svg{position:absolute;inset:0;display:block} svg{pointer-events:none}</style></head><body><img id="source"><svg id="annotations" xmlns="http://www.w3.org/2000/svg"></svg></body></html>',
        )
        const size = await page.evaluate(
            async ({ src, callouts }) => {
                const img = document.querySelector('#source')
                img.src = src
                await img.decode()
                const width = img.naturalWidth
                const height = img.naturalHeight
                const svg = document.querySelector('#annotations')
                svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
                svg.setAttribute('width', width)
                svg.setAttribute('height', height)
                const ns = 'http://www.w3.org/2000/svg'
                const add = (name, attributes) => {
                    const element = document.createElementNS(ns, name)
                    for (const [key, value] of Object.entries(attributes))
                        element.setAttribute(key, String(value))
                    svg.append(element)
                    return element
                }
                for (const { number, box, badge, arrow } of callouts) {
                    if (
                        box.x + box.width > width ||
                        box.y + box.height > height ||
                        badge.x < 16 ||
                        badge.y < 16 ||
                        badge.x > width - 16 ||
                        badge.y > height - 16 ||
                        (arrow &&
                            (arrow.x < 0 || arrow.y < 0 || arrow.x > width || arrow.y > height))
                    )
                        throw new Error(
                            `Callout ${number} exceeds image dimensions ${width}×${height}`,
                        )
                    // White under-strokes keep red outlines visible on both dark and light UI.
                    for (const [color, strokeWidth] of [
                        ['white', 7],
                        ['#a90018', 4],
                    ])
                        add('rect', {
                            x: box.x,
                            y: box.y,
                            width: box.width,
                            height: box.height,
                            rx: 3,
                            fill: 'none',
                            stroke: color,
                            'stroke-width': strokeWidth,
                        })
                    if (arrow) {
                        for (const [color, strokeWidth] of [
                            ['white', 7],
                            ['#a90018', 4],
                        ])
                            add('line', {
                                x1: badge.x,
                                y1: badge.y,
                                x2: arrow.x,
                                y2: arrow.y,
                                stroke: color,
                                'stroke-width': strokeWidth,
                                'stroke-linecap': 'round',
                            })
                        const angle = Math.atan2(arrow.y - badge.y, arrow.x - badge.x)
                        const left = [
                            arrow.x - 12 * Math.cos(angle - 0.5),
                            arrow.y - 12 * Math.sin(angle - 0.5),
                        ]
                        const right = [
                            arrow.x - 12 * Math.cos(angle + 0.5),
                            arrow.y - 12 * Math.sin(angle + 0.5),
                        ]
                        add('polygon', {
                            points: `${arrow.x},${arrow.y} ${left.join(',')} ${right.join(',')}`,
                            fill: '#a90018',
                            stroke: 'white',
                            'stroke-width': 1,
                        })
                    }
                    add('circle', {
                        cx: badge.x,
                        cy: badge.y,
                        r: 15,
                        fill: '#a90018',
                        stroke: 'white',
                        'stroke-width': 3,
                    })
                    const text = add('text', {
                        x: badge.x,
                        y: badge.y + 0.5,
                        fill: 'white',
                        'font-family': 'Arial, sans-serif',
                        'font-weight': 700,
                        'font-size': number < 10 ? 19 : 15,
                        'text-anchor': 'middle',
                        'dominant-baseline': 'central',
                    })
                    text.textContent = String(number)
                }
                return { width, height }
            },
            { src: `data:${type};base64,${input.toString('base64')}`, callouts: image.callouts },
        )
        await page.setViewportSize(size)
        await mkdir(dirname(resolve(image.output)), { recursive: true })
        await page.screenshot({ path: resolve(image.output), type: 'png', animations: 'disabled' })
        await page.close()
        console.log(`${image.input} -> ${image.output} (${size.width}×${size.height})`)
    }
} finally {
    await browser.close()
}
