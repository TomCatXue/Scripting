/* Pure-JS crypto for CTExcel's request envelope.
 *
 * The site encrypts login payloads as:
 *   requestData = base64(AES-128-CBC-PKCS7(JSON, key=utf8(hex16), iv=hex32))
 *   encrypted   = base64(RSA-PKCS1v1.5(hex16))
 *   sign        = base64(HMAC-SHA256(path|ts|nonce|iv|requestData, hex16))
 * Scripting's WebCrypto has no RSA PKCS#1 v1.5 encryption, so this file
 * implements AES-CBC, RSA public-key encryption and HMAC-SHA256 directly.
 */

export function randomHex(chars: number): string {
  const bytes = new Uint8Array(Math.ceil(chars / 2))
  const webCrypto: any = (globalThis as any).crypto
  if (webCrypto?.getRandomValues) {
    webCrypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256)
  }
  let out = ""
  for (const b of bytes) out += b.toString(16).padStart(2, "0")
  return out.slice(0, chars)
}

function randomBytes(length: number, nonzero = false): Uint8Array {
  const bytes = new Uint8Array(length)
  const webCrypto: any = (globalThis as any).crypto
  if (webCrypto?.getRandomValues) {
    webCrypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 256)
  }
  if (nonzero) {
    for (let i = 0; i < length; i++) {
      while (bytes[i] === 0) bytes[i] = 1 + Math.floor(Math.random() * 255)
    }
  }
  return bytes
}

export function utf8(text: string): Uint8Array {
  const Encoder: any = (globalThis as any).TextEncoder
  if (Encoder) return new Encoder().encode(text)
  const encoded = unescape(encodeURIComponent(text))
  const bytes = new Uint8Array(encoded.length)
  for (let i = 0; i < encoded.length; i++) bytes[i] = encoded.charCodeAt(i)
  return bytes
}

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"

export function base64Encode(bytes: Uint8Array): string {
  let out = ""
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0
    out += B64[a >> 2]
    out += B64[((a & 3) << 4) | (b >> 4)]
    out += i + 1 < bytes.length ? B64[((b & 15) << 2) | (c >> 6)] : "="
    out += i + 2 < bytes.length ? B64[c & 63] : "="
  }
  return out
}

export function base64Decode(text: string): Uint8Array {
  const clean = text.replace(/[^A-Za-z0-9+/=]/g, "")
  const out: number[] = []
  for (let i = 0; i < clean.length; i += 4) {
    const a = B64.indexOf(clean[i])
    const b = B64.indexOf(clean[i + 1] ?? "A")
    const c = clean[i + 2] === "=" || clean[i + 2] === undefined ? -1 : B64.indexOf(clean[i + 2])
    const d = clean[i + 3] === "=" || clean[i + 3] === undefined ? -1 : B64.indexOf(clean[i + 3])
    out.push(((a << 2) | (b >> 4)) & 0xff)
    if (c >= 0) out.push((((b & 15) << 4) | (c >> 2)) & 0xff)
    if (d >= 0) out.push((((c & 3) << 6) | d) & 0xff)
  }
  return new Uint8Array(out)
}

function hexDecode(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2)
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16)
  return bytes
}

/* -------------------------------------------------------------------------- */
/*  AES-128-CBC (encrypt only)                                                */
/* -------------------------------------------------------------------------- */

function gfMul(a: number, b: number): number {
  let result = 0
  let x = a
  let y = b
  while (y) {
    if (y & 1) result ^= x
    x = x & 0x80 ? ((x << 1) ^ 0x11b) & 0xff : (x << 1) & 0xff
    y >>= 1
  }
  return result
}

function gfPow(a: number, power: number): number {
  let result = 1
  let base = a
  let exp = power
  while (exp) {
    if (exp & 1) result = gfMul(result, base)
    base = gfMul(base, base)
    exp >>= 1
  }
  return result
}

const SBOX: number[] = (() => {
  const box: number[] = []
  for (let i = 0; i < 256; i++) {
    const inv = i === 0 ? 0 : gfPow(i, 254)
    let s = inv
    for (let r = 1; r <= 4; r++) s ^= ((inv << r) | (inv >> (8 - r))) & 0xff
    box.push((s ^ 0x63) & 0xff)
  }
  return box
})()

const RCON = [0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80, 0x1b, 0x36]

function expandKey(key: Uint8Array): Uint8Array {
  const words = new Uint8Array(176)
  words.set(key)
  for (let i = 4; i < 44; i++) {
    let t0 = words[(i - 1) * 4]
    let t1 = words[(i - 1) * 4 + 1]
    let t2 = words[(i - 1) * 4 + 2]
    let t3 = words[(i - 1) * 4 + 3]
    if (i % 4 === 0) {
      const rot0 = SBOX[t1] ^ RCON[i / 4 - 1]
      const rot1 = SBOX[t2]
      const rot2 = SBOX[t3]
      const rot3 = SBOX[t0]
      t0 = rot0
      t1 = rot1
      t2 = rot2
      t3 = rot3
    }
    words[i * 4] = words[(i - 4) * 4] ^ t0
    words[i * 4 + 1] = words[(i - 4) * 4 + 1] ^ t1
    words[i * 4 + 2] = words[(i - 4) * 4 + 2] ^ t2
    words[i * 4 + 3] = words[(i - 4) * 4 + 3] ^ t3
  }
  return words
}

function encryptBlock(block: Uint8Array, roundKeys: Uint8Array): Uint8Array {
  const state = new Uint8Array(block)
  const addRoundKey = (round: number) => {
    for (let i = 0; i < 16; i++) state[i] ^= roundKeys[round * 16 + i]
  }
  addRoundKey(0)
  for (let round = 1; round <= 10; round++) {
    for (let i = 0; i < 16; i++) state[i] = SBOX[state[i]]
    const shifted = new Uint8Array(16)
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        shifted[row + col * 4] = state[row + ((col + row) % 4) * 4]
      }
    }
    state.set(shifted)
    if (round < 10) {
      for (let col = 0; col < 4; col++) {
        const i = col * 4
        const a0 = state[i]
        const a1 = state[i + 1]
        const a2 = state[i + 2]
        const a3 = state[i + 3]
        state[i] = gfMul(a0, 2) ^ gfMul(a1, 3) ^ a2 ^ a3
        state[i + 1] = a0 ^ gfMul(a1, 2) ^ gfMul(a2, 3) ^ a3
        state[i + 2] = a0 ^ a1 ^ gfMul(a2, 2) ^ gfMul(a3, 3)
        state[i + 3] = gfMul(a0, 3) ^ a1 ^ a2 ^ gfMul(a3, 2)
      }
    }
    addRoundKey(round)
  }
  return state
}

export function aes128CbcEncryptBase64(plaintext: string, keyText: string, ivHex: string): string {
  const key = utf8(keyText)
  if (key.length !== 16) throw new Error("AES key must be 16 bytes")
  const iv = hexDecode(ivHex)
  const data = utf8(plaintext)
  const pad = 16 - (data.length % 16)
  const padded = new Uint8Array(data.length + pad)
  padded.set(data)
  padded.fill(pad, data.length)
  const roundKeys = expandKey(key)
  const out = new Uint8Array(padded.length)
  let previous: Uint8Array = iv
  for (let offset = 0; offset < padded.length; offset += 16) {
    const block = new Uint8Array(16)
    for (let i = 0; i < 16; i++) block[i] = padded[offset + i] ^ previous[i]
    const encrypted = encryptBlock(block, roundKeys)
    out.set(encrypted, offset)
    previous = encrypted
  }
  return base64Encode(out)
}

/* -------------------------------------------------------------------------- */
/*  SHA-256 / HMAC-SHA256                                                     */
/* -------------------------------------------------------------------------- */

const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]

function rotr(x: number, n: number): number {
  return ((x >>> n) | (x << (32 - n))) >>> 0
}

export function sha256(data: Uint8Array): Uint8Array {
  const hash = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ])
  const bitLength = data.length * 8
  const paddedLength = Math.ceil((data.length + 9) / 64) * 64
  const padded = new Uint8Array(paddedLength)
  padded.set(data)
  padded[data.length] = 0x80
  const view = new DataView(padded.buffer)
  view.setUint32(paddedLength - 4, bitLength >>> 0)
  view.setUint32(paddedLength - 8, Math.floor(bitLength / 0x100000000))
  const w = new Uint32Array(64)
  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4)
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0
    }
    let [a, b, c, d, e, f, g, h] = hash
    for (let i = 0; i < 64; i++) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)
      const ch = (e & f) ^ (~e & g)
      const temp1 = (h + s1 + ch + SHA256_K[i] + w[i]) >>> 0
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)
      const maj = (a & b) ^ (a & c) ^ (b & c)
      const temp2 = (s0 + maj) >>> 0
      h = g
      g = f
      f = e
      e = (d + temp1) >>> 0
      d = c
      c = b
      b = a
      a = (temp1 + temp2) >>> 0
    }
    hash[0] = (hash[0] + a) >>> 0
    hash[1] = (hash[1] + b) >>> 0
    hash[2] = (hash[2] + c) >>> 0
    hash[3] = (hash[3] + d) >>> 0
    hash[4] = (hash[4] + e) >>> 0
    hash[5] = (hash[5] + f) >>> 0
    hash[6] = (hash[6] + g) >>> 0
    hash[7] = (hash[7] + h) >>> 0
  }
  const out = new Uint8Array(32)
  const outView = new DataView(out.buffer)
  for (let i = 0; i < 8; i++) outView.setUint32(i * 4, hash[i])
  return out
}

export function hmacSha256Base64(message: string, keyText: string): string {
  let key = utf8(keyText)
  if (key.length > 64) key = sha256(key)
  const inner = new Uint8Array(64 + utf8(message).length)
  const outerPad = new Uint8Array(64)
  for (let i = 0; i < 64; i++) {
    const k = i < key.length ? key[i] : 0
    inner[i] = k ^ 0x36
    outerPad[i] = k ^ 0x5c
  }
  inner.set(utf8(message), 64)
  const innerHash = sha256(inner)
  const outer = new Uint8Array(64 + innerHash.length)
  outer.set(outerPad)
  outer.set(innerHash, 64)
  return base64Encode(sha256(outer))
}

/* -------------------------------------------------------------------------- */
/*  RSA PKCS#1 v1.5 public-key encryption                                     */
/* -------------------------------------------------------------------------- */

type DerNode = { tag: number; value: Uint8Array; children?: DerNode[] }

function readDer(bytes: Uint8Array, offset: number): { node: DerNode; next: number } {
  const tag = bytes[offset]
  let length = bytes[offset + 1]
  let header = 2
  if (length & 0x80) {
    const count = length & 0x7f
    length = 0
    for (let i = 0; i < count; i++) length = length * 256 + bytes[offset + 2 + i]
    header = 2 + count
  }
  const value = bytes.slice(offset + header, offset + header + length)
  const node: DerNode = { tag, value }
  if (tag === 0x30) {
    node.children = []
    let childOffset = 0
    while (childOffset < value.length) {
      const child = readDer(value, childOffset)
      node.children.push(child.node)
      childOffset = child.next
    }
  }
  return { node, next: offset + header + length }
}

function bytesToBigInt(bytes: Uint8Array): bigint {
  let value = BigInt(0)
  for (const b of bytes) value = (value << BigInt(8)) | BigInt(b)
  return value
}

function bigIntToBytes(value: bigint, length: number): Uint8Array {
  const bytes = new Uint8Array(length)
  let remaining = value
  for (let i = length - 1; i >= 0; i--) {
    bytes[i] = Number(remaining & BigInt(0xff))
    remaining >>= BigInt(8)
  }
  return bytes
}

function modPow(base: bigint, exponent: bigint, modulus: bigint): bigint {
  let result = BigInt(1)
  let b = base % modulus
  let e = exponent
  while (e > BigInt(0)) {
    if (e & BigInt(1)) result = (result * b) % modulus
    b = (b * b) % modulus
    e >>= BigInt(1)
  }
  return result
}

export function rsaPkcs1EncryptBase64(plaintext: string, publicKeyBase64: string): string {
  const der = base64Decode(publicKeyBase64)
  const spki = readDer(der, 0).node
  if (!spki.children || spki.children.length < 2) throw new Error("Invalid RSA public key")
  const bitString = spki.children[1].value
  if (bitString[0] !== 0) throw new Error("Invalid RSA public key")
  const rsaKey = readDer(bitString.slice(1), 0).node
  if (!rsaKey.children || rsaKey.children.length < 2) throw new Error("Invalid RSA public key")
  let modulusBytes = rsaKey.children[0].value
  while (modulusBytes.length > 1 && modulusBytes[0] === 0) modulusBytes = modulusBytes.slice(1)
  const modulus = bytesToBigInt(modulusBytes)
  const exponent = bytesToBigInt(rsaKey.children[1].value)
  const keyLength = modulusBytes.length
  const message = utf8(plaintext)
  if (message.length > keyLength - 11) throw new Error("RSA message too long")
  const padded = new Uint8Array(keyLength)
  padded[0] = 0x00
  padded[1] = 0x02
  const psLength = keyLength - message.length - 3
  padded.set(randomBytes(psLength, true), 2)
  padded[2 + psLength] = 0x00
  padded.set(message, 3 + psLength)
  const cipher = modPow(bytesToBigInt(padded), exponent, modulus)
  return base64Encode(bigIntToBytes(cipher, keyLength))
}
