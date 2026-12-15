#!/usr/bin/env node
/**
 * Read-only self-check for the DSH setup kit (DSH-Market + skill picker + GitHub connector).
 *
 * It reads the DSH profile's package.json, cordis.patch.yml, node_modules manifests and
 * whether a GitHub credential file exists. It never reads credential contents, never writes,
 * and never calls the network.
 *
 * Usage:
 *   node scripts/verify-toolkit.mjs [options]
 *
 * Options:
 *   --profile <name>      DSH profile name (default: DSH_PROFILE, else "desktop")
 *   --profile-dir <dir>   Use an explicit profile directory (wins over --profile)
 *   --dsh-home <dir>      DSH home (default: DSH_HOME, else ~/.dsh)
 *   --expect <csv>        Components expected to be installed: market,skill-picker,github
 *                         (default: all three)
 *   --json                Print machine-readable JSON
 *   --help                Show this help
 *
 * Exit codes: 0 = all expected components installed; 1 = some expected component missing or disabled;
 *             2 = usage or profile read error.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'

const COMPONENTS = {
  market: {
    label: 'DSH-Market',
    packageName: 'dshmarket',
    bundleName: 'dshmarket',
    rowId: 'dsh-market',
  },
  'skill-picker': {
    label: '技能选择入口',
    packageName: '@local/dsh-skill-entry',
    bundleName: '@local/dsh-skill-entry',
    rowId: 'skill-entry',
  },
  github: {
    label: 'GitHub 连接器',
    packageName: '@lornatang/dsh-github',
    bundleName: '@lornatang/dsh-github',
    rowId: 'github',
  },
}

const ALL_KEYS = Object.keys(COMPONENTS)

function usage() {
  return [
    'DSH 增强三件套只读自检',
    '',
    '用法: node scripts/verify-toolkit.mjs [选项]',
    '',
    '选项:',
    '  --profile <name>      DSH profile 名（默认取 DSH_PROFILE，否则 desktop）',
    '  --profile-dir <dir>   直接指定 profile 目录（优先于 --profile）',
    '  --dsh-home <dir>      DSH home（默认取 DSH_HOME，否则 ~/.dsh）；显式传入时优先于 DSH_PROFILE_DIR',
    '  --expect <csv>        期望已安装的组件：market,skill-picker,github（默认全部）',
    '  --json                输出 JSON',
    '  --help                显示本帮助',
    '',
    'Profile 解析优先级: --profile-dir > --profile > --dsh-home（配合 DSH_PROFILE 或 desktop）',
    '  > DSH_PROFILE_DIR > DSH_PROFILE > ~/.dsh/profiles/desktop。',
    '',
    '退出码: 0 全部期望组件已安装；1 有组件缺失、被禁用或无法静态判断；2 用法错误或 profile 无法读取。',
    '说明: 脚本只读 profile 的 package.json、cordis.patch.yml、node_modules 与 GitHub 凭据文件是否存在；',
    '      不读取令牌内容，不联网，不验证 GitHub 实时连接（实时连接用 mcp__github__get_me 验证）。',
  ].join('\n')
}

function parseArgs(argv) {
  const args = { json: false, help: false, profile: undefined, profileDir: undefined, dshHome: undefined, expect: undefined }
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i]
    const take = (name) => {
      const value = argv[++i]
      if (value === undefined || value.startsWith('--')) throw new Error(`${name} 需要一个值`)
      return value
    }
    if (token === '--json') args.json = true
    else if (token === '--help' || token === '-h') args.help = true
    else if (token === '--profile') args.profile = take(token)
    else if (token === '--profile-dir') args.profileDir = take(token)
    else if (token === '--dsh-home') args.dshHome = take(token)
    else if (token === '--expect') args.expect = take(token)
    else throw new Error(`未知参数: ${token}`)
  }
  if (args.expect !== undefined) {
    const keys = args.expect.split(',').map((s) => s.trim()).filter(Boolean)
    if (keys.length === 0) throw new Error('--expect 不能为空')
    for (const key of keys) {
      if (!(key in COMPONENTS)) throw new Error(`--expect 含未知组件: ${key}（可选: ${ALL_KEYS.join(', ')}）`)
    }
    args.expect = [...new Set(keys)]
  }
  return args
}

function resolveProfile(args, env) {
  if (args.profileDir) {
    const dir = path.resolve(args.profileDir)
    return { name: path.basename(dir), dir }
  }
  const dshHome = path.resolve(args.dshHome ?? env.DSH_HOME ?? path.join(os.homedir(), '.dsh'))
  if (args.profile) return { name: args.profile, dir: path.join(dshHome, 'profiles', args.profile) }
  // An explicit --dsh-home wins over the ambient DSH_PROFILE_DIR, so pointing the
  // script at another installation does not silently read the current profile.
  if (args.dshHome) {
    const name = env.DSH_PROFILE || 'desktop'
    return { name, dir: path.join(dshHome, 'profiles', name) }
  }
  if (env.DSH_PROFILE_DIR) {
    const dir = path.resolve(env.DSH_PROFILE_DIR)
    return { name: env.DSH_PROFILE || path.basename(dir), dir }
  }
  if (env.DSH_PROFILE) return { name: env.DSH_PROFILE, dir: path.join(dshHome, 'profiles', env.DSH_PROFILE) }
  return { name: 'desktop', dir: path.join(dshHome, 'profiles', 'desktop') }
}

function unquote(value) {
  const trimmed = value.trim()
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    return trimmed.slice(1, -1)
  }
  return trimmed
}

/**
 * Minimal reader for the top-level entries of a DSH cordis.patch.yml.
 * Only list items at column 0 are override entries; nested lists (for example
 * `config.items` or an `insert:` list) are ignored. It is deliberately not a
 * general YAML parser.
 */
function parsePatchEntries(text) {
  const entries = []
  let current = null
  for (const raw of text.split(/\r?\n/)) {
    if (raw.trim() === '' || raw.trimStart().startsWith('#')) continue
    const item = raw.match(/^(\s*)-\s*(.*)$/)
    if (item) {
      if (item[1].length !== 0) continue // nested list item, not a top-level override
      if (current !== null) entries.push(current)
      current = { keyIndent: 2, id: undefined, name: undefined, disabled: undefined, disabledRaw: undefined }
      const kv = item[2].match(/^([A-Za-z0-9_-]+):\s*(.*)$/)
      if (kv) assignEntryKey(current, kv[1], kv[2])
      continue
    }
    if (current === null) continue
    const kv = raw.match(/^(\s*)([A-Za-z0-9_-]+):\s*(.*)$/)
    if (kv && kv[1].length === current.keyIndent) assignEntryKey(current, kv[2], kv[3])
  }
  if (current !== null) entries.push(current)
  return entries
}

function stripInlineComment(value) {
  return value.replace(/\s+#.*$/, '').trim()
}

function assignEntryKey(entry, key, rawValue) {
  const value = unquote(stripInlineComment(rawValue))
  if (key === 'id') entry.id = value
  else if (key === 'name') entry.name = value
  else if (key === 'disabled') {
    if (/^(true|yes|on|1)$/i.test(value)) {
      entry.disabled = true
      entry.disabledRaw = value
    } else if (/^(false|no|off|0)$/i.test(value)) {
      entry.disabled = false
      entry.disabledRaw = value
    } else {
      // For example a `!!js` expression: the effective value cannot be known statically.
      entry.disabled = undefined
      entry.disabledRaw = rawValue.trim()
    }
  }
}

function matchesComponent(entry, def) {
  const ids = [def.rowId, `include:${def.rowId}`, def.packageName, def.bundleName, `include:${def.bundleName}`]
  const names = [def.packageName, def.bundleName, def.rowId]
  return (entry.id !== undefined && ids.includes(entry.id)) || (entry.name !== undefined && names.includes(entry.name))
}

/**
 * DSH applies patch entries in order, so the last matching entry that sets
 * `disabled` wins. A non-literal `disabled` value is reported as unknown.
 */
function resolvePatchState(patchEntries, def) {
  let disabled
  let unknown
  let matched = 0
  for (const entry of patchEntries) {
    if (!matchesComponent(entry, def)) continue
    matched++
    if (entry.disabled !== undefined) {
      disabled = entry.disabled
      unknown = undefined
    } else if (entry.disabledRaw !== undefined) {
      disabled = undefined
      unknown = entry.disabledRaw
    }
  }
  return { matched, disabled: disabled === true, unknown }
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
}

function checkCredentialFiles(profileDir) {
  const dataDir = path.join(profileDir, 'data')
  try {
    return fs.readdirSync(dataDir).filter((name) => /^dsh-github-.*\.json$/.test(name))
  } catch {
    return []
  }
}

function evaluateComponent(key, def, ctx) {
  const notes = []
  const dependency = Object.prototype.hasOwnProperty.call(ctx.deps, def.packageName)
    ? ctx.deps[def.packageName]
    : undefined
  const depPresent = dependency !== undefined
  const bundlePresent = ctx.bundles.includes(def.bundleName)
  const pkgDir = path.join(ctx.profileDir, 'node_modules', ...def.packageName.split('/'))
  const pkgJsonPath = path.join(pkgDir, 'package.json')
  let pkgVersion
  let pkgInstalled = false
  if (fs.existsSync(pkgJsonPath)) {
    try {
      pkgVersion = readJson(pkgJsonPath).version
      pkgInstalled = true
    } catch {
      notes.push(`无法解析 ${pkgJsonPath}`)
    }
  }
  const patchState = resolvePatchState(ctx.patchEntries, def)
  if (patchState.disabled) {
    notes.push('cordis.patch.yml 中最后一条匹配项把该组件设为 disabled: true')
  } else if (patchState.unknown !== undefined) {
    notes.push(`cordis.patch.yml 中 disabled 的值无法静态判断（${patchState.unknown}）；请用 list_plugins 确认实际状态`)
  }
  if (dependency !== undefined && /^link:/i.test(dependency)) notes.push(`以 link 安装：${dependency}`)
  if (key === 'github') {
    const credentialFiles = checkCredentialFiles(ctx.profileDir)
    if (credentialFiles.length > 0) {
      notes.push(`凭据文件存在：${credentialFiles.join(', ')}（未读取内容）`)
    } else {
      notes.push('未找到 GitHub 凭据文件；实时连接请在 设置 → GitHub 完成授权，并用 mcp__github__get_me 验证')
    }
  }
  const patchOk = !patchState.disabled && patchState.unknown === undefined
  const ok = depPresent && bundlePresent && pkgInstalled && patchOk
  return {
    key,
    label: def.label,
    ok,
    version: pkgVersion,
    packageName: def.packageName,
    checks: {
      dependency: { ok: depPresent, spec: depPresent ? dependency : undefined },
      bundle: { ok: bundlePresent },
      package: { ok: pkgInstalled, path: pkgDir, version: pkgVersion },
      patch: { ok: patchOk, disabled: patchState.disabled, unknown: patchState.unknown, matched: patchState.matched },
    },
    notes,
  }
}

function renderText(result) {
  const lines = []
  lines.push('DSH 增强三件套自检')
  lines.push(`Profile: ${result.profile.name}  (${result.profile.dir})`)
  lines.push(`期望组件: ${result.expected.join(', ')}`)
  lines.push('')
  for (const key of result.expected) {
    const c = result.components[key]
    const status = c.ok ? 'PASS' : 'FAIL'
    const version = c.version ? ` — ${c.packageName}@${c.version}` : ''
    lines.push(`[${status}] ${c.label}${version}`)
    lines.push(`  - 依赖: ${c.checks.dependency.ok ? c.checks.dependency.spec : '缺失'}`)
    lines.push(`  - bundle 列表: ${c.checks.bundle.ok ? '已列出' : '缺失'}`)
    lines.push(`  - 安装目录: ${c.checks.package.ok ? '已安装' : '缺失'}`)
    const patchLabel = c.checks.patch.unknown !== undefined ? '无法判断' : c.checks.patch.disabled ? '是' : '否'
    lines.push(`  - patch 禁用: ${patchLabel}`)
    for (const note of c.notes) lines.push(`  - 说明: ${note}`)
    lines.push('')
  }
  const warnings = result.expected.reduce((count, key) => {
    const c = result.components[key]
    return count + (c.ok ? c.notes.filter((n) => !/以 link 安装|凭据文件存在/.test(n)).length : 0)
  }, 0)
  lines.push(`结果: ${result.summary.passed}/${result.summary.total} 个期望组件已安装${warnings > 0 ? `；${warnings} 条提示` : ''}。`)
  if (result.summary.passed < result.summary.total) {
    lines.push('缺失、被禁用或无法静态判断的组件见上方 FAIL 行；安装步骤见 SKILL.md 与对应 references。')
  }
  return lines.join('\n')
}

function main() {
  let args
  try {
    args = parseArgs(process.argv.slice(2))
  } catch (error) {
    console.error(`参数错误: ${error.message}`)
    console.error('使用 --help 查看用法。')
    process.exitCode = 2
    return
  }
  if (args.help) {
    console.log(usage())
    return
  }
  const profile = resolveProfile(args, process.env)
  const expected = args.expect ?? ALL_KEYS
  const pkgPath = path.join(profile.dir, 'package.json')
  let pkg
  try {
    pkg = readJson(pkgPath)
  } catch (error) {
    const message = `无法读取 profile 的 package.json: ${pkgPath}（${error.message}）`
    if (args.json) console.log(JSON.stringify({ ok: false, error: message, profile }, null, 2))
    else console.error(message + '\n请用 --profile 或 --profile-dir 指定正确的 profile；用 --help 查看用法。')
    process.exitCode = 2
    return
  }
  const bundles = Array.isArray(pkg?.dsh?.profile?.bundles) ? pkg.dsh.profile.bundles : []
  const deps = pkg?.dependencies && typeof pkg.dependencies === 'object' ? pkg.dependencies : {}
  const patchPath = path.join(profile.dir, 'cordis.patch.yml')
  let patchEntries = []
  if (fs.existsSync(patchPath)) {
    try {
      patchEntries = parsePatchEntries(fs.readFileSync(patchPath, 'utf8'))
    } catch (error) {
      patchEntries = []
      // A malformed patch should not hide the rest of the report.
      console.error(`警告: 无法读取 ${patchPath}: ${error.message}`)
    }
  }
  const ctx = { profileDir: profile.dir, bundles, deps, patchEntries }
  const components = {}
  for (const key of expected) components[key] = evaluateComponent(key, COMPONENTS[key], ctx)
  const passed = expected.filter((key) => components[key].ok).length
  const result = {
    ok: passed === expected.length,
    profile,
    expected,
    components,
    summary: { passed, total: expected.length },
  }
  if (args.json) console.log(JSON.stringify(result, null, 2))
  else console.log(renderText(result))
  process.exitCode = result.ok ? 0 : 1
}

main()
