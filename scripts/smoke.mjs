/**
 * Local smoke checks (no Figma runtime). Run after `npm run build`.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')

function fail(msg) {
  console.error('FAIL:', msg)
  process.exit(1)
}

function ok(msg) {
  console.log('OK:', msg)
}

const manifestPath = path.join(root, 'manifest.json')
if (!fs.existsSync(manifestPath)) {
  fail('manifest.json missing (run npm run build)')
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))

if (manifest.api !== '1.0.0') fail(`unexpected api: ${manifest.api}`)
ok('manifest api 1.0.0')

if (!Array.isArray(manifest.editorType) || !manifest.editorType.includes('dev')) {
  fail('editorType should include dev for Dev Mode codegen')
}
ok('editorType includes figma + dev')

const requiredCaps = ['codegen', 'inspect', 'vscode']
for (const c of requiredCaps) {
  if (!manifest.capabilities?.includes(c)) fail(`missing capability: ${c}`)
}
ok('capabilities codegen, inspect, vscode')

if (manifest.networkAccess?.allowedDomains?.[0] !== 'none') {
  fail('networkAccess.allowedDomains should be ["none"]')
}
ok('networkAccess locked down')

for (const rel of [manifest.main, manifest.ui]) {
  const p = path.join(root, rel)
  if (!fs.existsSync(p)) fail(`bundle missing: ${rel}`)
}
ok('build/main.js and build/ui.js exist')

const langs = manifest.codegenLanguages?.map((x) => x.value) ?? []
if (langs.length !== 1 || langs[0] !== 'design-md') {
  fail(`expected exactly one codegen tab "design-md", got ${langs.join(', ')}`)
}
ok('single design-md codegen tab')

if (Array.isArray(manifest.codegenPreferences) && manifest.codegenPreferences.length > 0) {
  fail('codegenPreferences should be empty (radical simplification)')
}
ok('no codegen preferences')

if (!Array.isArray(manifest.menu) || manifest.menu.length < 1) {
  fail('menu should have at least one entry')
}
const menuItems = manifest.menu.filter((item) => item.separator !== true)
if (menuItems.length !== 1) {
  fail(`expected exactly one menu command, got ${menuItems.length}`)
}
const soleMenu = menuItems[0]
if (soleMenu.name !== 'Open AI Handoff…') {
  fail(`expected sole menu "Open AI Handoff…", got "${soleMenu.name}"`)
}
if (typeof soleMenu.command !== 'string' || !soleMenu.command) {
  fail('menu item missing command')
}
ok('single Open AI Handoff menu entry')

const relaunch = manifest.relaunchButtons
if (!Array.isArray(relaunch) || relaunch.length === 0) fail('relaunchButtons missing')
const regen = relaunch.find((b) => b.command === 'regenerate')
if (!regen) fail('relaunch command "regenerate" missing')
if (regen.multipleSelection !== true) fail('regenerate should allow multipleSelection')
ok('relaunch regenerate present')

const mainSrc = fs.readFileSync(path.join(root, 'src', 'main.ts'), 'utf8')
if (!mainSrc.includes("setRelaunchData({ regenerate:")) {
  fail('main.ts setRelaunchData key must be "regenerate" to match manifest relaunchButtons')
}
ok('setRelaunchData key matches manifest regenerate')

const mainJs = fs.readFileSync(path.join(root, 'build', 'main.js'), 'utf8')
if (mainJs.includes('quickGenerate')) {
  fail('build/main.js should not export removed quickGenerate handler')
}

const uiJs = fs.readFileSync(path.join(root, 'build', 'ui.js'), 'utf8')
if (!uiJs.includes('SCREEN.md') && !uiJs.includes('AI Handoff')) {
  fail('build/ui.js should include the SCREEN.md UI strings')
}
ok('ui bundle includes the expected microcopy')

console.log('\nAll local smoke checks passed.')
console.log('Manual (Figma Desktop): Plugins -> Development -> Import plugin from manifest...')
console.log('Then: select a frame, click Generate, Copy markdown, Cancel during run, Document mode walks every page.')
