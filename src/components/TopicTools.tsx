import { useState } from 'react'
import { Spline, SquareDashed, Braces, StickyNote, Link2, SquarePen, Trash2, X } from 'lucide-react'
import {
  beginRelation,
  frame,
  summarize,
  erase,
  change,
  patchTopic,
  selectedTopic,
  set,
  useMind,
  chooseMark,
  updateRelation,
} from '../core/store'
import { webLink } from '../core/model'
import { Modal, summaryShortcut } from './Dialogs'

export function TopicTools() {
  const { mark, extra, connecting, doc } = useMind()
  const relation = doc.relations?.some((r) => r.id === mark)
  return (
    <div className="topic-tools surface" role="toolbar" aria-label="主题工具">
      {connecting ? (
        <>
          <span>请点击第二个主题</span>
          <button title="取消联系 (Esc)" onClick={() => set({ connecting: null })}>
            <X />
            取消
          </button>
        </>
      ) : mark ? (
        <>
          <button onClick={() => chooseMark(mark, true)}>
            <SquarePen />
            编辑说明
          </button>
          <button onClick={() => erase()}>
            <Trash2 />
            删除{relation ? '联系' : '外框'}
          </button>
          {relation && <small>拖动端点改连接，拖动紫点调弧度</small>}
        </>
      ) : (
        <>
          {!!extra.length && <small>已选 {extra.length + 1} 项</small>}
          <button title="联系 (Ctrl+Shift+R)" onClick={beginRelation}>
            <Spline />
            联系
          </button>
          <button title="外框 (Ctrl+Shift+B)" onClick={frame}>
            <SquareDashed />
            外框
          </button>
          <button title={'概要 (' + summaryShortcut() + ')'} onClick={summarize}>
            <Braces />
            概要
          </button>
          <i />
          <button title="笔记 (Ctrl+Shift+N)" onClick={() => set({ dialog: 'note' })}>
            <StickyNote />
            笔记
          </button>
          <button title="超链接 (Ctrl+K)" onClick={() => set({ dialog: 'link' })}>
            <Link2 />
            超链接
          </button>
        </>
      )}
    </div>
  )
}

export function DetailDialog() {
  const { mark, dialog, doc } = useMind()
  const r = doc.relations?.find((r) => r.id === mark),
    f = doc.frames?.find((f) => f.id === mark)
  const t = selectedTopic()
  const label = dialog === 'label'
  const title = label ? (r ? '联系说明' : '外框说明') : dialog === 'note' ? '主题笔记' : '超链接'
  const initial = (label ? (r ?? f)?.text : dialog === 'note' ? t.note : t.link) ?? ''
  const [text, edit] = useState(initial),
    [error, fail] = useState(false)
  const close = () => set({ dialog: null })
  function commit(value: string) {
    value = value.trim()
    if (label) {
      if (r) updateRelation({ ...r, text: value })
      else if (f) change({ frames: doc.frames?.map((n) => (n === f ? { ...n, text: value } : n)) })
    } else if (dialog === 'note') patchTopic(t.id, { note: value || undefined })
    else {
      const link = value ? webLink(value) : undefined
      if (value && !link) return fail(true)
      patchTopic(t.id, { link })
    }
    close()
  }
  return (
    <Modal title={title} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          commit(text)
        }}
      >
        {!label && <p className="hint mb-3 truncate">{t.text}</p>}
        {dialog === 'note' ? (
          <textarea
            className="field w-full note-editor"
            aria-label={title}
            autoFocus
            placeholder="记录详细内容…"
            value={text}
            onChange={(e) => edit(e.target.value)}
            onKeyDown={(e) => {
              if (
                !e.nativeEvent.isComposing &&
                (e.ctrlKey || e.metaKey) &&
                ['Enter', 's'].includes(e.key)
              ) {
                e.preventDefault()
                commit(text)
              }
            }}
          />
        ) : (
          <input
            autoFocus
            className="field w-full"
            aria-label={title}
            placeholder={label ? '输入说明，按 Enter 确认' : 'https://example.com'}
            value={text}
            onChange={(e) => {
              edit(e.target.value)
              fail(false)
            }}
            onFocus={(e) => e.target.select()}
          />
        )}
        {error && (
          <p role="alert" className="mt-2 text-red-500">
            请输入以 https:// 或 http:// 开头且不含账号密码的网址
          </p>
        )}
        <div className="flex justify-end gap-2 mt-4">
          {initial && (
            <button type="button" className="secondary mr-auto" onClick={() => commit('')}>
              移除
            </button>
          )}
          <button type="button" className="secondary" onClick={close}>
            取消
          </button>
          <button className="primary" type="submit">
            保存
          </button>
        </div>
      </form>
    </Modal>
  )
}
