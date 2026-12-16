import { useState, type ReactNode } from 'react'
import { X, FilePlus2, Import, Copy, Trash2, Check, PenLine, Search, FileJson } from 'lucide-react'
import { change, openFile, deleteFile, rename, reveal, useMind } from '../core/store'
import { newMap, id, type MapFile } from '../core/model'
export type Close = () => void
export function Modal({ title, close, children }: { title: string; close: Close; children: ReactNode }) {
  return (
    <div
      className="backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="modal" role="dialog" aria-modal aria-label={title}>
        <header className="row">
          <h2>{title}</h2>
          <button className="btn" title="关闭" onClick={close}>
            <X size={18} />
          </button>
        </header>
        {children}
      </div>
    </div>
  )
}
export function Files({ close, load }: { close: Close; load: Close }) {
  const files = useMind((s) => s.files),
    doc = useMind((s) => s.doc)
  const [editing, edit] = useState(''),
    [query, setQuery] = useState(''),
    [del, setDel] = useState<MapFile | null>(null)
  if (del)
    return (
      <Modal title="删除导图" close={close}>
        <p className="my-5">确定删除「{del.name}」？删除后无法恢复。</p>
        <div className="flex justify-end gap-3">
          <button className="secondary" onClick={() => setDel(null)}>
            取消
          </button>
          <button
            className="danger"
            onClick={() => {
              deleteFile(del)
              setDel(null)
            }}
          >
            确认删除
          </button>
        </div>
      </Modal>
    )
  return (
    <Modal title="我的导图" close={close}>
      <div className="flex gap-2 mb-4">
        <input
          className="field min-w-0 flex-1"
          placeholder="搜索本地文件"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button className="secondary" onClick={load}>
          <Import />
          导入
        </button>
        <button
          className="primary"
          onClick={() => {
            openFile(newMap(), true)
            close()
          }}
        >
          <FilePlus2 />
          新建
        </button>
      </div>
      <div className="file-list">
        {files
          .filter((f) => f.name.toLowerCase().includes(query.toLowerCase()))
          .map((f) => (
            <div key={f.id} className="file-row flex gap-2 items-center">
              <FileJson size={20} className="accent shrink-0" />
              {editing === f.id ? (
                <input
                  className="field flex-1 min-w-0"
                  defaultValue={f.name}
                  maxLength={100}
                  autoFocus
                  onFocus={(e) => e.target.select()}
                  onBlur={(e) => {
                    rename(f, e.target.value)
                    edit('')
                  }}
                  onKeyDown={(e) => {
                    if (!e.nativeEvent.isComposing && e.key === 'Enter') e.currentTarget.blur()
                  }}
                />
              ) : (
                <button
                  className="flex-1 min-w-0 text-left"
                  onClick={() => {
                    if (doc.id !== f.id) openFile(f)
                    close()
                  }}
                >
                  <b className="block truncate">{f.name}</b>
                  <small>
                    {f.topics.length} 个主题 ·{' '}
                    {new Date(f.updated).toLocaleString('zh-CN', { hour12: false })}
                  </small>
                </button>
              )}
              {f.id === doc.id && <Check size={16} className="accent" />}
              <button className="btn" title="重命名" onClick={() => edit(f.id)}>
                <PenLine />
              </button>
              <button
                className="btn"
                title="创建副本"
                onClick={() => {
                  openFile({ ...f, id: id(), name: f.name + ' 副本' }, true)
                  close()
                }}
              >
                <Copy />
              </button>
              <button className="btn" title="删除导图" onClick={() => setDel(f)}>
                <Trash2 />
              </button>
            </div>
          ))}
      </div>
      <p className="hint mt-4">导图保存在当前浏览器中。清理网站数据前，请导出 JSON 备份。</p>
    </Modal>
  )
}
export function Find({ close }: { close: Close }) {
  const [q, query] = useState(''),
    [replacement, replace] = useState(''),
    [index, position] = useState(0)
  const topics = useMind((s) => s.doc.topics)
  const found = topics.filter((t) => t.text.toLowerCase().includes(q.toLowerCase()))
  const first = index % (found.length || 1)
  const current = found[first]
  function jump(t: typeof current) {
    if (t) {
      close()
      reveal(t)
    }
  }
  function apply(all: boolean) {
    if (!q || !found.length) return
    const pattern = new RegExp(q.replace(/[.*+?^$()|[\]\\]/g, '\\$&'), all ? 'gi' : 'i')
    const next = topics.map((t) => {
      if (!all && t !== current) return t
      const text = t.text.replace(pattern, () => replacement)
      return text === t.text ? t : { ...t, text: text.trim() ? text : '未命名主题' }
    })
    if (next.some((t, i) => t !== topics[i])) change({ topics: next })
    if (!all && next[topics.indexOf(current)].text.toLowerCase().includes(q.toLowerCase()))
      position(index + 1)
    else position(all ? 0 : index % found.length)
  }
  return (
    <Modal close={close} title="查找与替换">
      <input
        className="field w-full"
        autoFocus
        placeholder="输入主题内容"
        onChange={(e) => {
          query(e.target.value)
          position(0)
        }}
        onKeyDown={(e) => {
          if (!e.nativeEvent.isComposing && e.key === 'Enter') jump(current)
        }}
      />
      <div className="flex gap-2 my-3">
        <input
          className="field min-w-0 flex-1"
          placeholder="替换为"
          value={replacement}
          onChange={(e) => replace(e.target.value)}
          onKeyDown={(e) => {
            if (!e.nativeEvent.isComposing && e.key === 'Enter') apply(false)
          }}
        />
        <button className="secondary" disabled={!q || !current} onClick={() => apply(false)}>
          替换
        </button>
        <button className="primary" disabled={!q || !current} onClick={() => apply(true)}>
          全部替换
        </button>
      </div>
      <div className="row hint">
        <span>匹配 {found.length} 个主题</span>
        <button disabled={found.length < 2} onClick={() => position((index + 1) % found.length)}>
          下一个
        </button>
      </div>
      <div className="file-list mt-2">
        {found.slice(first, first + 100).map((t) => (
          <button
            key={t.id}
            onClick={() => jump(t)}
            className="menu-item w-full"
            aria-current={t === current}
          >
            <Search size={15} />
            <span className="truncate">{t.text}</span>
          </button>
        ))}
        {!current && <div className="hint p-4">没有匹配的主题</div>}
      </div>
    </Modal>
  )
}

export function summaryShortcut() {
  return localStorage.getItem('summaryShortcut') || 'Ctrl+]'
}
export function Shortcuts({ close }: { close: Close }) {
  return (
    <Modal title="快捷键与操作" close={close}>
      <p className="hint mb-3">Mac 用 ⌘ 代替 Ctrl，⌥ 代替 Alt。浏览器占用快捷键时可点击工具栏。</p>
      <label className="row help-item">
        创建概要
        <select
          className="field"
          defaultValue={summaryShortcut()}
          onChange={(e) => localStorage.setItem('summaryShortcut', e.target.value)}
        >
          {['Ctrl+]', 'Ctrl+Shift+G', 'Ctrl+Shift+M'].map((key) => (
            <option key={key}>{key}</option>
          ))}
        </select>
      </label>
      {[
        ['新建 / 打开 / 保存并备份', 'Ctrl + N / O / S'],
        ['添加子主题 / 后方同级主题', 'Tab / Enter'],
        ['前方同级主题 / 父主题', 'Shift + Enter / Ctrl + Enter'],
        ['自由主题 / 多选', '双击空白处 / Ctrl 或 Shift + 单击'],
        ['编辑主题 / 覆盖文字', '空格、双击或 F2 / 直接打字'],
        ['确认 / 换行 / 取消', 'Enter / Shift + Enter / Esc'],
        ['移动选择 / 同级排序', '方向键 / Alt + ↑ ↓'],
        ['删除分支 / 仅删主题', 'Delete / Ctrl + Delete'],
        ['创建副本 / 折叠或展开', 'Ctrl + D / Ctrl + /'],
        ['撤销 / 重做', 'Ctrl + Z / Ctrl + Shift + Z'],
        ['复制 / 剪切 / 粘贴', 'Ctrl + C / X / V'],
        ['联系 / 外框 / 笔记', 'Ctrl + Shift + R / B / N'],
        ['编辑线或框的说明', '双击或选中后按空格'],
        ['超链接 / 查找替换', 'Ctrl + K / F'],
        ['添加图片到主题', '拖入图片 / Ctrl + V'],
        ['选择 / 抓手 / 专注模式', '取消选择后按 V / H / F'],
        ['适应画布 / 原始大小', '取消选择后按 1 / 0'],
      ].map(([a, b]) => (
        <div className="row help-item" key={a}>
          {a}
          <kbd>{b}</kbd>
        </div>
      ))}
      <p className="hint mt-4">
        拖动主题中心至另一个主题，出现高亮后松开即可调整层级。拖动画布平移，滚轮缩放。
      </p>
    </Modal>
  )
}
