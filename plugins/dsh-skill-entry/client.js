window.__ModuleLoader__.load({
  id: '@local/dsh-skill-entry',
  factory(require) {
    const React = require('react')
    const { createPortal } = require('react-dom')
    const { useState, useEffect, useRef, useCallback } = React
    const h = React.createElement
    const NS = 'skill-entry'

    // Namespace dictionaries registered through the Client locale service; the
    // same table is the fallback while the locale service is still resolving.
    const MESSAGES = {
      zh: {
        button: '技能',
        panel: '选择技能',
        placeholder: '搜索技能',
        loading: '正在加载技能…',
        empty: '当前会话没有可用技能',
        failed: '技能列表加载失败',
        retry: '重试',
        insertFailed: '插入失败，请直接在输入框输入 /技能名',
        hint: '选中后插入 /技能名，发送即可调用',
        userOnly: '仅手动调用',
        close: '关闭',
      },
      en: {
        button: 'Skills',
        panel: 'Pick a skill',
        placeholder: 'Search skills',
        loading: 'Loading skills…',
        empty: 'No skills available in this session',
        failed: 'Could not load the skill list',
        retry: 'Retry',
        insertFailed: 'Insert failed — type /name in the composer',
        hint: 'Picking inserts /name; send it to load the skill',
        userOnly: 'User-only',
        close: 'Close',
      },
    }

    function detectLanguage() {
      const raw = (typeof navigator !== 'undefined' && navigator.language) || 'en'
      return raw.toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en'
    }

    const STYLE_ID = 'dsh-skill-entry-styles'
    const CSS = [
      '.dsh-skill-entry-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover-solid)}',
      '.dsh-skill-entry-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
      '.dsh-skill-entry-search{width:100%;box-sizing:border-box;border:none;outline:none;border-radius:8px;',
      'padding:7px 10px;font:inherit;font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary);',
      'background:var(--dsw-alias-bg-layer-2)}',
      '.dsh-skill-entry-search::placeholder{color:var(--dsw-alias-label-secondary)}',
      '.dsh-skill-entry-row{display:block;width:100%;box-sizing:border-box;text-align:left;border:none;',
      'background:transparent;border-radius:8px;padding:7px 10px;cursor:pointer;font:inherit}',
      '.dsh-skill-entry-row.is-active{background:var(--dsw-alias-bg-layer-2)}',
      '.dsh-skill-entry-name{display:block;font-size:13px;line-height:20px;font-weight:500;',
      'color:var(--dsw-alias-label-primary)}',
      '.dsh-skill-entry-desc{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;',
      'font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
      '.dsh-skill-entry-meta{display:block;font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary)}',
      '.dsh-skill-entry-body{overflow-y:auto;overscroll-behavior:contain;padding:2px 4px}',
      '.dsh-skill-entry-status{padding:14px 12px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
      '.dsh-skill-entry-error{color:var(--dsw-alias-state-error-primary)}',
      '.dsh-skill-entry-footer{border-top:1px solid var(--dsw-alias-border-l1);padding:6px 10px 4px;',
      'font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary)}',
    ].join('')

    function SparkleGlyph({ size }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 16 16', 'aria-hidden': 'true', focusable: 'false',
        style: { display: 'block' },
      }, h('path', {
        d: 'M8 1.6l1.55 4.25L13.8 7.4l-4.25 1.55L8 13.2 6.45 8.95 2.2 7.4l4.25-1.55L8 1.6z',
        fill: 'currentColor',
      }))
    }

    function SkillEntry(props) {
      const { sessionId, inputActions, loadSkills, appendDraft, t } = props
      const lang = detectLanguage()

      const msg = useCallback((key) => {
        if (typeof t === 'function') {
          const translated = t(key)
          if (typeof translated === 'string' && translated !== key) return translated
        }
        const table = MESSAGES[lang] || MESSAGES.en
        return Object.prototype.hasOwnProperty.call(table, key) ? table[key] : key
      }, [t, lang])

      const [open, setOpen] = useState(false)
      const [status, setStatus] = useState('idle') // idle | loading | ready | error
      const [items, setItems] = useState([])
      const [failure, setFailure] = useState('')
      const [query, setQuery] = useState('')
      const [active, setActive] = useState(0)
      const [notice, setNotice] = useState('')
      const [, setLayoutTick] = useState(0)

      const buttonRef = useRef(null)
      const popupRef = useRef(null)
      const searchRef = useRef(null)
      const abortRef = useRef(null)

      const abortFetch = useCallback(() => {
        if (abortRef.current !== null) {
          abortRef.current.abort()
          abortRef.current = null
        }
      }, [])

      const load = useCallback((silent) => {
        if (typeof loadSkills !== 'function') {
          setStatus('error')
          setFailure('')
          return
        }
        abortFetch()
        const controller = new AbortController()
        abortRef.current = controller
        if (silent !== true) {
          setStatus('loading')
          setFailure('')
        }
        let pending
        try {
          pending = loadSkills(controller.signal)
        } catch (error) {
          pending = Promise.reject(error)
        }
        Promise.resolve(pending).then(
          (list) => {
            if (controller.signal.aborted) return
            abortRef.current = null
            setItems(Array.isArray(list) ? list : [])
            setStatus('ready')
          },
          (error) => {
            if (controller.signal.aborted) return
            abortRef.current = null
            // A background refresh keeps the previous list; a first load shows the failure.
            if (silent === true) return
            setStatus('error')
            setFailure(error instanceof Error ? error.message : String(error))
          },
        )
      }, [loadSkills, abortFetch])

      const close = useCallback(() => {
        setOpen(false)
        setQuery('')
        setActive(0)
        setNotice('')
        abortFetch()
      }, [abortFetch])

      const toggle = useCallback(() => {
        if (open) {
          close()
          return
        }
        setNotice('')
        setOpen(true)
        // The catalog belongs to the Session and its preset, so every open
        // refetches; an existing list stays visible while it refreshes.
        load(items.length > 0)
      }, [open, close, load, items.length])

      useEffect(() => {
        if (open && status === 'ready' && searchRef.current !== null) searchRef.current.focus()
      }, [open, status])

      useEffect(() => () => abortFetch(), [abortFetch])

      useEffect(() => {
        if (!open) return undefined
        const onPointerDown = (event) => {
          const target = event.target
          if (popupRef.current !== null && popupRef.current.contains(target)) return
          if (buttonRef.current !== null && buttonRef.current.contains(target)) return
          close()
        }
        const onKeyDown = (event) => {
          if (event.key !== 'Escape') return
          event.stopPropagation()
          close()
        }
        document.addEventListener('mousedown', onPointerDown, true)
        document.addEventListener('keydown', onKeyDown, true)
        return () => {
          document.removeEventListener('mousedown', onPointerDown, true)
          document.removeEventListener('keydown', onKeyDown, true)
        }
      }, [open, close])

      useEffect(() => {
        if (!open) return undefined
        // Bump a counter so the portal re-renders and recomputes its anchor rect
        // when the composer moves (window resize or any scroll).
        const onLayout = () => setLayoutTick((tick) => tick + 1)
        window.addEventListener('resize', onLayout)
        window.addEventListener('scroll', onLayout, true)
        return () => {
          window.removeEventListener('resize', onLayout)
          window.removeEventListener('scroll', onLayout, true)
        }
      }, [open])

      const needle = query.trim().toLowerCase()
      const filtered = needle === ''
        ? items
        : items.filter((skill) => {
          const name = typeof skill.name === 'string' ? skill.name.toLowerCase() : ''
          const description = typeof skill.description === 'string' ? skill.description.toLowerCase() : ''
          return name.indexOf(needle) >= 0 || description.indexOf(needle) >= 0
        })

      useEffect(() => {
        setActive(0)
      }, [query])

      const pick = useCallback((skill) => {
        if (skill === undefined || skill === null) return
        const text = '/' + skill.name + ' '
        let inserted = false
        const actions = inputActions
        if (actions !== undefined && actions !== null) {
          try {
            if (typeof actions.captureInsertion === 'function' && typeof actions.insertText === 'function') {
              const span = actions.captureInsertion()
              if (span !== undefined && span !== null) inserted = actions.insertText(text, span) === true
              if (!inserted) {
                const retrySpan = actions.captureInsertion()
                if (retrySpan !== undefined && retrySpan !== null) inserted = actions.insertText(text, retrySpan) === true
              }
            }
          } catch (error) {
            inserted = false
          }
        }
        if (!inserted && typeof appendDraft === 'function') {
          try {
            inserted = appendDraft(text) === true
          } catch (error) {
            inserted = false
          }
        }
        if (!inserted) {
          setNotice(msg('insertFailed'))
          return
        }
        setNotice('')
        try {
          if (actions !== undefined && actions !== null && typeof actions.focus === 'function') actions.focus()
        } catch (error) {
          // A focus failure must not turn a successful insertion into an error.
        }
        close()
      }, [inputActions, appendDraft, msg, close])

      const button = h('button', {
        ref: buttonRef,
        type: 'button',
        className: 'dsh-skill-entry-btn',
        title: msg('button'),
        'aria-label': msg('button'),
        'aria-haspopup': 'dialog',
        'aria-expanded': open ? 'true' : 'false',
        onClick: toggle,
        style: {
          display: 'grid',
          placeItems: 'center',
          flex: 'none',
          width: 32,
          height: 32,
          padding: 0,
          border: 'none',
          borderRadius: 9999,
          background: 'var(--dsw-specific-selector)',
          color: 'var(--dsw-alias-label-primary)',
          cursor: 'pointer',
        },
      }, h(SparkleGlyph, { size: 16 }))

      let popup = null
      if (open) {
        const rect = buttonRef.current !== null ? buttonRef.current.getBoundingClientRect() : null
        const vw = window.innerWidth
        const vh = window.innerHeight
        const width = Math.min(360, Math.max(240, vw - 16))
        const left = rect !== null ? Math.max(8, Math.min(rect.left, vw - width - 8)) : 8
        const bottom = rect !== null ? Math.max(8, vh - rect.top + 8) : 88

        let body = null
        if (status === 'loading' || status === 'idle') {
          body = h('div', { className: 'dsh-skill-entry-status' }, msg('loading'))
        } else if (status === 'error') {
          body = h('div', { className: 'dsh-skill-entry-status dsh-skill-entry-error' },
            h('div', null, msg('failed')),
            failure !== '' ? h('div', { style: { opacity: 0.8 } }, failure) : null,
            h('button', {
              type: 'button',
              onClick: () => load(false),
              style: {
                marginTop: 8,
                padding: '4px 10px',
                border: '1px solid var(--dsw-alias-border-l1)',
                borderRadius: 6,
                background: 'transparent',
                color: 'var(--dsw-alias-label-primary)',
                font: 'inherit',
                fontSize: 12,
                cursor: 'pointer',
              },
            }, msg('retry')),
          )
        } else if (filtered.length === 0) {
          body = h('div', { className: 'dsh-skill-entry-status' }, msg('empty'))
        } else {
          body = h('div', { className: 'dsh-skill-entry-body', role: 'listbox', 'aria-label': msg('panel') },
            filtered.map((skill, index) => h('button', {
              key: skill.name,
              type: 'button',
              role: 'option',
              'aria-selected': index === active ? 'true' : 'false',
              className: 'dsh-skill-entry-row' + (index === active ? ' is-active' : ''),
              onMouseEnter: () => setActive(index),
              onClick: () => pick(skill),
            },
            h('span', { className: 'dsh-skill-entry-name' }, '/' + skill.name),
            typeof skill.description === 'string' && skill.description !== ''
              ? h('span', { className: 'dsh-skill-entry-desc' }, skill.description)
              : null,
            skill.modelInvocable === false
              ? h('span', { className: 'dsh-skill-entry-meta' }, msg('userOnly'))
              : null,
            )),
          )
        }

        const panel = h('div', {
          ref: popupRef,
          role: 'dialog',
          'aria-label': msg('panel'),
          style: {
            position: 'fixed',
            left: left,
            bottom: bottom,
            width: width,
            maxHeight: Math.min(380, vh - 24),
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            padding: 8,
            boxSizing: 'border-box',
            background: 'var(--dsw-alias-bg-overlay)',
            border: '1px solid var(--dsw-alias-border-l1)',
            borderRadius: 12,
            boxShadow: '0 12px 32px rgba(0, 0, 0, 0.18)',
            zIndex: 4000,
            fontFamily: 'inherit',
          },
        },
        h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px' } },
          h('span', { style: { fontSize: 12, lineHeight: '16px', fontWeight: 600, color: 'var(--dsw-alias-label-secondary)' } }, msg('panel')),
          h('button', {
            type: 'button',
            'aria-label': msg('close'),
            title: msg('close'),
            onClick: close,
            style: {
              border: 'none',
              background: 'transparent',
              padding: 0,
              width: 18,
              height: 18,
              cursor: 'pointer',
              color: 'var(--dsw-alias-label-secondary)',
              font: 'inherit',
              fontSize: 14,
              lineHeight: '18px',
            },
          }, '×'),
        ),
        h('input', {
          ref: searchRef,
          className: 'dsh-skill-entry-search',
          type: 'text',
          value: query,
          placeholder: msg('placeholder'),
          'aria-label': msg('placeholder'),
          onChange: (event) => setQuery(event.target.value),
          onKeyDown: (event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault()
              setActive((current) => Math.min(filtered.length - 1, current + 1))
            } else if (event.key === 'ArrowUp') {
              event.preventDefault()
              setActive((current) => Math.max(0, current - 1))
            } else if (event.key === 'Enter') {
              event.preventDefault()
              pick(filtered[active])
            }
          },
        }),
        body,
        h('div', { className: 'dsh-skill-entry-footer' },
          notice !== '' ? h('span', { className: 'dsh-skill-entry-error' }, notice) : msg('hint'),
        ),
        )

        popup = createPortal !== undefined ? createPortal(panel, document.body) : panel
      }

      return h(React.Fragment, null, h('style', null, CSS), button, popup)
    }

    /**
     * Resolve the Session skill catalog remote without making it a hard
     * injection: a missing remote renders the error state instead of keeping
     * the whole Client module from loading.
     */
    function resolveSkills(ctx, sessionId) {
      const candidates = []
      try {
        if (typeof ctx.get === 'function') {
          candidates.push(ctx.get('remote.skills'))
          const remote = ctx.get('remote')
          if (remote !== undefined && remote !== null) candidates.push(remote.skills)
          const sessions = ctx.get('sessions')
          const scope = sessions !== undefined && sessions !== null && typeof sessions.scope === 'function'
            ? sessions.scope(sessionId)
            : undefined
          if (scope !== undefined && scope !== null && typeof scope.get === 'function') {
            const scoped = scope.get('remote')
            if (scoped !== undefined && scoped !== null) candidates.push(scoped.skills)
            candidates.push(scope.get('remote.skills'))
          }
        }
      } catch (error) {
        // Any resolution failure falls through to the unavailable branch.
      }
      for (const candidate of candidates) {
        if (candidate !== undefined && candidate !== null && typeof candidate.list === 'function') return candidate
      }
      return undefined
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        const slots = typeof ctx.get === 'function' ? ctx.get('slots') : undefined
        if (slots === undefined || slots === null || typeof slots.inject !== 'function') return

        ctx.effect(() => {
          const locale = typeof ctx.get === 'function' ? ctx.get('locale') : undefined
          if (locale !== undefined && locale !== null && typeof locale.register === 'function') {
            return locale.register(NS, { zh: MESSAGES.zh, en: MESSAGES.en })
          }
          return () => {}
        }, 'skill-entry: dictionaries')

        slots.inject('conversation.input.left', () => slots.register({
          name: 'conversation.input.left',
          id: 'skill-entry',
          order: 20,
          locale: NS,
          inject: (sessionId) => {
            const sessions = typeof ctx.get === 'function' ? ctx.get('sessions') : undefined
            return {
              loadSkills: async (signal) => {
                const skills = resolveSkills(ctx, sessionId)
                if (skills === undefined) {
                  throw new Error('the skill catalog remote is unavailable in this page')
                }
                const result = await skills.list({ sessionId }, signal)
                if (result === undefined || result === null || result.ok !== true) {
                  const code = result !== undefined && result !== null && result.error !== undefined ? result.error.code : 'unknown'
                  const message = result !== undefined && result !== null && result.error !== undefined
                    ? result.error.message
                    : 'the skill catalog returned no result'
                  throw new Error(message + ' (' + code + ')')
                }
                return result.value !== undefined && result.value !== null ? result.value.skills : []
              },
              appendDraft: (text) => {
                try {
                  const binding = sessions !== undefined && sessions !== null && typeof sessions.binding === 'function'
                    ? sessions.binding(sessionId)
                    : undefined
                  const scope = sessions !== undefined && sessions !== null && typeof sessions.scope === 'function'
                    ? sessions.scope(sessionId)
                    : undefined
                  const conversation = scope !== undefined && scope !== null && typeof scope.get === 'function'
                    ? scope.get('conversation')
                    : undefined
                  if (binding === undefined || conversation === undefined || conversation === null) return false
                  const input = conversation.input
                  if (input === undefined || input === null || typeof input.requestDraftInitialization !== 'function') return false
                  return input.requestDraftInitialization(binding, { prompt: text, whenDraftExists: 'append' }) === 'applied'
                } catch (error) {
                  return false
                }
              },
            }
          },
        }, SkillEntry))
      },
    }
  },
})
