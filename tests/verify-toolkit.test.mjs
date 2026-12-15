import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('../scripts/verify-toolkit.mjs', import.meta.url))
const VERSIONS = {
  dshmarket: '1.88.1',
  '@lornatang/dsh-github': '0.1.16',
  '@local/dsh-skill-entry': '1.0.0',
}
const ALL = ['dshmarket', '@lornatang/dsh-github', '@local/dsh-skill-entry']
const DEPS = {
  dshmarket: '^1.88.1',
  '@lornatang/dsh-github': '0.1.16',
  '@local/dsh-skill-entry': 'link:C:/tmp/dsh-skill-entry',
}

function makeProfile(t, { bundles = ALL, deps = DEPS, dirs = ALL, patch = '', credential = true, dir: targetDir } = {}) {
  const dir = targetDir ?? fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-setup-kit-'))
  fs.mkdirSync(dir, { recursive: true })
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  fs.writeFileSync(
    path.join(dir, 'package.json'),
    JSON.stringify({ name: 'fixture', private: true, dependencies: deps, dsh: { profile: { bundles } } }, null, 2),
  )
  for (const name of dirs) {
    const pkgDir = path.join(dir, 'node_modules', ...name.split('/'))
    fs.mkdirSync(pkgDir, { recursive: true })
    fs.writeFileSync(path.join(pkgDir, 'package.json'), JSON.stringify({ name, version: VERSIONS[name] ?? '1.0.0' }))
  }
  if (patch !== '') fs.writeFileSync(path.join(dir, 'cordis.patch.yml'), patch)
  if (credential) {
    fs.mkdirSync(path.join(dir, 'data'), { recursive: true })
    fs.writeFileSync(path.join(dir, 'data', 'dsh-github-github-abc123.json'), '{"note":"not a real credential"}')
  }
  return dir
}

function runWith(args, env = {}) {
  return spawnSync(process.execPath, [script, ...args], {
    encoding: 'utf8',
    env: { ...process.env, DSH_PROFILE_DIR: '', DSH_PROFILE: '', DSH_HOME: '', ...env },
  })
}

function run(dir, args = [], env = {}) {
  return runWith(['--profile-dir', dir, ...args], env)
}

test('reports all three components as installed', (t) => {
  const dir = makeProfile(t)
  const result = run(dir)
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /\[PASS\] DSH-Market — dshmarket@1\.88\.1/)
  assert.match(result.stdout, /\[PASS\] 技能选择入口 — @local\/dsh-skill-entry@1\.0\.0/)
  assert.match(result.stdout, /\[PASS\] GitHub 连接器 — @lornatang\/dsh-github@0\.1\.16/)
  assert.match(result.stdout, /3\/3 个期望组件已安装/)
  assert.match(result.stdout, /凭据文件存在/)
})

test('fails when the market bundle is missing', (t) => {
  const dir = makeProfile(t, {
    bundles: ALL.filter((name) => name !== 'dshmarket'),
    dirs: ALL.filter((name) => name !== 'dshmarket'),
  })
  const result = run(dir)
  assert.equal(result.status, 1)
  assert.match(result.stdout, /\[FAIL\] DSH-Market/)
  assert.match(result.stdout, /\[PASS\] 技能选择入口/)
  assert.match(result.stdout, /2\/3 个期望组件已安装/)
})

test('supports checking a subset with --expect', (t) => {
  const dir = makeProfile(t, {
    bundles: ['dshmarket'],
    deps: { dshmarket: '^1.88.1' },
    dirs: ['dshmarket'],
  })
  const result = run(dir, ['--expect', 'market'])
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /1\/1 个期望组件已安装/)
  assert.doesNotMatch(result.stdout, /GitHub 连接器/)
})

test('fails when a component is disabled in cordis.patch.yml', (t) => {
  const dir = makeProfile(t, { patch: "- id: skill-entry\n  disabled: true\n" })
  const result = run(dir)
  assert.equal(result.status, 1)
  assert.match(result.stdout, /\[FAIL\] 技能选择入口/)
  assert.match(result.stdout, /cordis\.patch\.yml 中最后一条匹配项/)
})

test('ignores nested config keys when reading patch entries', (t) => {
  const dir = makeProfile(t, {
    patch: [
      '- id: some-other-plugin',
      '  config:',
      '    id: skill-entry',
      '    disabled: true',
      '',
    ].join('\n'),
  })
  const result = run(dir)
  assert.equal(result.status, 0, result.stdout)
  assert.match(result.stdout, /3\/3 个期望组件已安装/)
})

test('ignores a nested list item under config.items', (t) => {
  const dir = makeProfile(t, {
    patch: [
      '- id: some-other-plugin',
      '  config:',
      '    items:',
      '      - id: skill-entry',
      '        disabled: true',
      '',
    ].join('\n'),
  })
  const result = run(dir)
  assert.equal(result.status, 0, result.stdout)
  assert.match(result.stdout, /3\/3 个期望组件已安装/)
})

test('uses the last matching patch entry for disabled (true then false = enabled)', (t) => {
  const dir = makeProfile(t, {
    patch: [
      '- id: skill-entry',
      '  disabled: true',
      '- id: skill-entry',
      '  disabled: false',
      '',
    ].join('\n'),
  })
  const result = run(dir)
  assert.equal(result.status, 0, result.stdout)
  assert.match(result.stdout, /\[PASS\] 技能选择入口/)
})

test('uses the last matching patch entry for disabled (false then true = disabled)', (t) => {
  const dir = makeProfile(t, {
    patch: [
      '- id: skill-entry',
      '  disabled: false',
      '- id: skill-entry',
      '  disabled: true',
      '',
    ].join('\n'),
  })
  const result = run(dir)
  assert.equal(result.status, 1)
  assert.match(result.stdout, /\[FAIL\] 技能选择入口/)
  assert.match(result.stdout, /patch 禁用: 是/)
})

test('recognizes the include:<row> form of a disabled entry', (t) => {
  const dir = makeProfile(t, { patch: '- id: include:skill-entry\n  disabled: true\n' })
  const result = run(dir)
  assert.equal(result.status, 1)
  assert.match(result.stdout, /\[FAIL\] 技能选择入口/)
})

test('reports an unknown patch expression instead of passing', (t) => {
  const dir = makeProfile(t, { patch: "- id: skill-entry\n  disabled: !!js 'true'\n" })
  const result = run(dir)
  assert.equal(result.status, 1)
  assert.match(result.stdout, /\[FAIL\] 技能选择入口/)
  assert.match(result.stdout, /patch 禁用: 无法判断/)
  assert.match(result.stdout, /无法静态判断/)
})

test('an explicit --dsh-home wins over DSH_PROFILE_DIR', (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-setup-kit-home-'))
  t.after(() => fs.rmSync(home, { recursive: true, force: true }))
  const homeProfile = makeProfile(t, { dir: path.join(home, 'profiles', 'desktop') })
  const other = makeProfile(t, {
    bundles: ['dshmarket'],
    deps: { dshmarket: '^1.88.1' },
    dirs: ['dshmarket'],
  })
  const result = runWith(['--dsh-home', home], { DSH_PROFILE_DIR: other })
  assert.equal(result.status, 0, result.stdout)
  assert.match(result.stdout, /3\/3 个期望组件已安装/)
  assert.ok(result.stdout.includes(homeProfile))
})

test('prints parseable JSON and still passes when no GitHub credential file exists', (t) => {
  const dir = makeProfile(t, { credential: false })
  const result = run(dir, ['--json'])
  assert.equal(result.status, 0, result.stderr)
  const data = JSON.parse(result.stdout)
  assert.equal(data.ok, true)
  assert.equal(data.summary.passed, 3)
  assert.equal(data.summary.total, 3)
  assert.equal(data.components.market.version, '1.88.1')
  assert.equal(data.components.github.checks.patch.ok, true)
  assert.match(data.components.github.notes.join('\n'), /未找到 GitHub 凭据文件/)
})

test('exits 2 with a clear error for a missing profile', () => {
  const missing = path.join(os.tmpdir(), `dsh-setup-kit-missing-${process.pid}`)
  const result = run(missing)
  assert.equal(result.status, 2)
  assert.match(result.stderr, /无法读取 profile 的 package\.json/)
})

test('rejects unknown --expect values', (t) => {
  const dir = makeProfile(t)
  const result = run(dir, ['--expect', 'nope'])
  assert.equal(result.status, 2)
  assert.match(result.stderr, /未知组件/)
})
