// Los hooks de git del repo (.githooks). Los de Claude Code no corren en los
// hilos de un proyecto, así que lo que nunca debe pasar se frena aquí:
// - commit-msg quita el enlace de sesión y la firma de herramientas. Del 6 al 22
//   de diciembre de 2026 lo llevaban 1,198 de 1,252 commits, en un repo público.
// - pre-push corre la revisión corta y detiene el push si queda en rojo.
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const GANCHOS = fileURLToPath(new URL('../../.githooks', import.meta.url))

// Sin las variables que git pone al correr un hook ni la configuración del equipo.
const ENTORNO = {
  ...Object.fromEntries(Object.entries(process.env).filter(([nombre]) => !nombre.startsWith('GIT_'))),
  GIT_CONFIG_GLOBAL: os.devNull,
  GIT_CONFIG_NOSYSTEM: '1',
}

function repositorio(t, { ganchos = true } = {}) {
  const raiz = mkdtempSync(path.join(os.tmpdir(), 'ganchos-git-'))
  t.after(() => rmSync(raiz, { recursive: true, force: true }))
  const repo = path.join(raiz, 'repo')
  const remoto = path.join(raiz, 'remoto.git')
  const git = (...args) => execFileSync('git', args, { cwd: repo, env: ENTORNO, encoding: 'utf8', stdio: 'pipe' })
  mkdirSync(path.join(repo, 'scripts'), { recursive: true })
  mkdirSync(path.join(repo, 'frontend/node_modules'), { recursive: true })
  execFileSync('git', ['init', '--quiet', '--bare', remoto], { env: ENTORNO })
  git('init', '--quiet', '--initial-branch=main')
  git('config', 'user.name', 'Prueba')
  git('config', 'user.email', 'prueba@example.com')
  git('remote', 'add', 'origin', remoto)
  cpSync(GANCHOS, path.join(repo, '.githooks'), { recursive: true })
  if (ganchos) git('config', 'core.hooksPath', '.githooks')
  // El doble de la revisión corta: dice lo mismo que la real y sale con el código pedido.
  const revision = (estado) =>
    writeFileSync(path.join(repo, 'scripts/preflight-rapido.mjs'), `console.log('${estado} de 9 pasos en rojo')\nprocess.exit(${estado})\n`)
  revision(0)
  const commit = (mensaje) => {
    git('commit', '--quiet', '--allow-empty', '-m', mensaje)
    return git('log', '-1', '--format=%B').trimEnd()
  }
  const push = (...args) => spawnSync('git', ['push', '--quiet', 'origin', ...args], { cwd: repo, env: ENTORNO, encoding: 'utf8' })
  const enRemoto = (rama) => execFileSync('git', ['ls-remote', remoto, rama], { env: ENTORNO, encoding: 'utf8' }).trim() !== ''
  return { commit, push, enRemoto, revision }
}

const MENSAJE = [
  'fix(carga): conserva los ceros a la izquierda',
  '',
  'Los códigos de Claude Bernard, sede 03, llegaban como 3.',
  '',
  'Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>',
  'Co-authored-by: Ana Pérez <ana@example.com>',
  'Claude-Session: https://claude.ai/code/session_01Prueba',
  '🤖 Generated with [Claude Code](https://claude.com/claude-code)',
  'https://claude.ai/code/session_01Prueba',
].join('\n')

test('los hooks son ejecutables: sin ese permiso git los ignora', () => {
  for (const nombre of ['commit-msg', 'pre-push']) {
    assert.ok(statSync(path.join(GANCHOS, nombre)).mode & 0o100, `${nombre} no es ejecutable`)
  }
})

test('commit-msg quita la sesión y la firma, y conserva lo demás', (t) => {
  assert.equal(repositorio(t).commit(MENSAJE), [
    'fix(carga): conserva los ceros a la izquierda',
    '',
    'Los códigos de Claude Bernard, sede 03, llegaban como 3.',
    '',
    'Co-authored-by: Ana Pérez <ana@example.com>',
  ].join('\n'))
})

test('sin el hook activado el enlace de sesión queda en el commit', (t) => {
  assert.match(repositorio(t, { ganchos: false }).commit(MENSAJE), /claude\.ai\/code\/session_/)
})

test('pre-push detiene el push cuando la revisión corta queda en rojo', (t) => {
  const { commit, push, enRemoto, revision } = repositorio(t)
  commit('feat: uno')
  revision(1)
  const rojo = push('main')
  assert.notEqual(rojo.status, 0)
  assert.match(rojo.stdout + rojo.stderr, /1 de 9 pasos en rojo/)
  assert.match(rojo.stderr, /no se empujó/)
  assert.equal(enRemoto('main'), false)
})

test('pre-push deja pasar una revisión en verde y no la corre al borrar una rama', (t) => {
  const { commit, push, enRemoto, revision } = repositorio(t)
  commit('feat: uno')
  assert.equal(push('main', 'main:vieja').status, 0)
  assert.equal(enRemoto('main') && enRemoto('vieja'), true)
  revision(1)
  assert.equal(push('--delete', 'vieja').status, 0)
  assert.equal(enRemoto('vieja'), false)
})
