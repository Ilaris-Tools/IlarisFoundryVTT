const SEGMENT_ID = 0x18538067n
const INFO_ID = 0x1549a966n
const DURATION_ID = 0x4489n
const TIMECODE_SCALE_ID = 0x2ad7b1n

function readVint(buffer, offset, isId = false) {
    if (offset >= buffer.length)
        throw new Error('Unexpected end of WebM while reading EBML integer.')
    const first = buffer[offset]
    let length = 1
    let marker = 0x80
    while (length <= 8 && !(first & marker)) {
        length += 1
        marker >>= 1
    }
    if (length > 8 || offset + length > buffer.length)
        throw new Error('Invalid EBML variable-length integer.')
    let value = BigInt(first & (isId ? 0xff : marker - 1))
    for (let index = 1; index < length; index += 1)
        value = (value << 8n) | BigInt(buffer[offset + index])
    return { length, value }
}

function readElement(buffer, offset) {
    const id = readVint(buffer, offset, true)
    const size = readVint(buffer, offset + id.length)
    const dataStart = offset + id.length + size.length
    const unknownSize = size.value === (1n << BigInt(7 * size.length)) - 1n
    const dataEnd = unknownSize ? buffer.length : dataStart + Number(size.value)
    if (dataEnd > buffer.length)
        throw new Error('EBML element extends past the end of the WebM file.')
    return {
        id: id.value,
        start: offset,
        idLength: id.length,
        sizeStart: offset + id.length,
        sizeLength: size.length,
        dataStart,
        dataEnd,
        unknownSize,
        sizeValue: size.value,
    }
}

function encodeSize(value) {
    const size = BigInt(value)
    for (let length = 1; length <= 8; length += 1) {
        const max = (1n << BigInt(7 * length)) - 2n
        if (size <= max) {
            let marked = size | (1n << BigInt(7 * length))
            const result = Buffer.alloc(length)
            for (let index = length - 1; index >= 0; index -= 1) {
                result[index] = Number(marked & 0xffn)
                marked >>= 8n
            }
            return result
        }
    }
    throw new Error('WebM element is too large to encode.')
}

function makeElement(id, payload) {
    const idBytes = []
    for (let value = id; value > 0n; value >>= 8n) idBytes.unshift(Number(value & 0xffn))
    return Buffer.concat([Buffer.from(idBytes), encodeSize(payload.length), payload])
}

function crc32(buffer) {
    let crc = 0xffffffff
    for (const byte of buffer) {
        crc ^= byte
        for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
    }
    return (crc ^ 0xffffffff) >>> 0
}

function unsignedValue(buffer) {
    let value = 0n
    for (const byte of buffer) value = (value << 8n) | BigInt(byte)
    return Number(value)
}

function crcElement(buffer) {
    let offset = 0
    while (offset < buffer.length) {
        const child = readElement(buffer, offset)
        if (child.id === 0xbfn) return child
        if (child.unknownSize) break
        offset = child.dataEnd
    }
    return undefined
}

function updateInfo(infoPayload, durationSeconds) {
    let offset = 0
    let timestampScale = 1_000_000
    let durationElement
    while (offset < infoPayload.length) {
        const child = readElement(infoPayload, offset)
        if (child.id === TIMECODE_SCALE_ID)
            timestampScale = unsignedValue(infoPayload.subarray(child.dataStart, child.dataEnd))
        if (child.id === DURATION_ID) durationElement = child
        if (child.unknownSize) break
        offset = child.dataEnd
    }
    const ticks = (durationSeconds * 1_000_000_000) / timestampScale
    const value = Buffer.alloc(8)
    value.writeDoubleBE(ticks)
    let updated
    if (durationElement) {
        if (durationElement.dataEnd - durationElement.dataStart !== 8)
            throw new Error('Existing WebM Duration value is not a 64-bit float.')
        updated = Buffer.from(infoPayload)
        value.copy(updated, durationElement.dataStart)
    } else {
        updated = Buffer.concat([infoPayload, makeElement(DURATION_ID, value)])
    }
    const checksum = crcElement(updated)
    if (checksum) {
        const crcInput = Buffer.concat([
            updated.subarray(0, checksum.start),
            updated.subarray(checksum.dataEnd),
        ])
        updated.writeUInt32BE(crc32(crcInput), checksum.dataStart)
    }
    return updated
}

/** Add/update the EBML Info Duration field so players can seek and display a finite runtime. */
export function setWebmDuration(buffer, durationSeconds) {
    if (!Number.isFinite(durationSeconds) || durationSeconds <= 0)
        throw new Error('Duration must be a positive finite number.')
    let segment
    let offset = 0
    while (offset < buffer.length) {
        const element = readElement(buffer, offset)
        if (element.id === SEGMENT_ID) {
            segment = element
            break
        }
        if (element.unknownSize) break
        offset = element.dataEnd
    }
    if (!segment) throw new Error('WebM Segment element was not found.')

    let info
    offset = segment.dataStart
    while (offset < segment.dataEnd) {
        const element = readElement(buffer, offset)
        if (element.id === INFO_ID) {
            info = element
            break
        }
        if (element.unknownSize) break
        offset = element.dataEnd
    }
    if (!info) throw new Error('WebM Segment Info element was not found before the media clusters.')
    const oldPayload = buffer.subarray(info.dataStart, info.dataEnd)
    const newPayload = updateInfo(oldPayload, durationSeconds)
    const newInfo = Buffer.concat([
        buffer.subarray(info.start, info.sizeStart),
        encodeSize(newPayload.length),
        newPayload,
    ])
    const oldSegmentPayloadLength = buffer.length - segment.dataStart
    const newSegmentPayloadLength =
        oldSegmentPayloadLength + newInfo.length - (info.dataEnd - info.start)
    const segmentSize = segment.unknownSize
        ? buffer.subarray(segment.sizeStart, segment.dataStart)
        : encodeSize(newSegmentPayloadLength)
    const newSegmentHeader = Buffer.concat([
        buffer.subarray(segment.start, segment.sizeStart),
        segmentSize,
    ])
    return Buffer.concat([
        buffer.subarray(0, segment.start),
        newSegmentHeader,
        buffer.subarray(segment.dataStart, info.start),
        newInfo,
        buffer.subarray(info.dataEnd),
    ])
}
