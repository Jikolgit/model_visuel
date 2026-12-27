/**
 * Change la couleur de base d'un matériau dans un GLB (sans réexporter depuis Blender).
 * Usage : node scripts/tint_glb_material.js <fichier.glb> <nom_du_materiau> <#RRGGBB> [fichier_sortie.glb]
 */
import fs from 'node:fs'

const [file, materialName, hex, out = file] = process.argv.slice(2)
if (!file || !materialName || !/^#[0-9a-f]{6}$/i.test(hex || '')) {
  console.error('Usage: node scripts/tint_glb_material.js <fichier.glb> <materiau> <#RRGGBB> [sortie.glb]')
  process.exit(1)
}

const buf = fs.readFileSync(file)
if (buf.toString('ascii', 0, 4) !== 'glTF' || buf.readUInt32LE(4) !== 2) {
  throw new Error('Fichier GLB invalide ou version non prise en charge')
}

const jsonLen = buf.readUInt32LE(12)
const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'))
const rest = buf.subarray(20 + jsonLen)

const srgbToLinear = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))
const linear = [
  srgbToLinear(parseInt(hex.slice(1, 3), 16) / 255),
  srgbToLinear(parseInt(hex.slice(3, 5), 16) / 255),
  srgbToLinear(parseInt(hex.slice(5, 7), 16) / 255),
]

const material = (json.materials || []).find((m) => m.name === materialName)
if (!material) {
  throw new Error(`Matériau « ${materialName} » introuvable`)
}
material.pbrMetallicRoughness ??= {}
const alpha = material.pbrMetallicRoughness.baseColorFactor?.[3] ?? 1
material.pbrMetallicRoughness.baseColorFactor = [...linear, alpha]

// Le chunk JSON doit être aligné sur 4 octets (remplissage par espaces).
let jsonBytes = Buffer.from(JSON.stringify(json), 'utf8')
const jsonPad = (4 - (jsonBytes.length % 4)) % 4
if (jsonPad) jsonBytes = Buffer.concat([jsonBytes, Buffer.alloc(jsonPad, 0x20)])

const totalLen = 12 + 8 + jsonBytes.length + rest.length
const header = Buffer.alloc(12)
header.write('glTF', 0, 'ascii')
header.writeUInt32LE(2, 4)
header.writeUInt32LE(totalLen, 8)

const jsonHeader = Buffer.alloc(8)
jsonHeader.writeUInt32LE(jsonBytes.length, 0)
jsonHeader.writeUInt32LE(0x4e4f534a, 4) // "JSON"

fs.writeFileSync(out, Buffer.concat([header, jsonHeader, jsonBytes, rest]))
console.log(`${materialName} -> ${hex.toUpperCase()} (linéaire ${linear.map((v) => v.toFixed(4)).join(', ')}) : ${out}`)
