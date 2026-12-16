import { useState, type ReactNode } from 'react'
import { X, FilePlus2, Import, Copy, Trash2, Check, PenLine, Search, FileJson } from 'lucide-react'
import { get, openFile, deleteFile, rename, reveal, useMind } from '../core/store'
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
  const [q, query] = useState('')
  const found = get().doc.topics.filter((t) => t.text.toLowerCase().includes(q.trim().toLowerCase()))
  function jump(t: (typeof found)[number]) {
    if (t) {
      close()
      reveal(t)
    }
  }
  return (
    <Modal close={close} title="查找主题">
      <input
        className="field w-full"
        autoFocus
        placeholder="输入主题内容"
        onChange={(e) => query(e.target.value)}
        onKeyDown={(e) => {
          if (!e.nativeEvent.isComposing && e.key === 'Enter') jump(found[0])
        }}
      />
      <div className="file-list mt-3">
        {found.slice(0, 100).map((t) => (
          <button key={t.id} onClick={() => jump(t)} className="menu-item w-full">
            <Search size={15} />
            <span className="truncate">{t.text}</span>
          </button>
        ))}
        {!found.length && <div className="hint p-4">没有匹配的主题</div>}
      </div>
    </Modal>
  )
}
export function Shortcuts({ close }: { close: Close }) {
  return (
    <Modal title="快捷键与操作" close={close}>
      {[
        ['添加子主题 / 同级主题', 'Tab / Enter'],
        ['编辑主题 / 文字换行', '双击或 F2 / Shift + Enter'],
        ['结束编辑 / 取消编辑', 'Enter / Esc'],
        ['折叠或展开分支', 'Ctrl + /'],
        ['删除选中分支', 'Delete / Backspace'],
        ['撤销 / 重做', 'Ctrl + Z / Ctrl + Shift + Z'],
        ['复制 / 剪切 / 粘贴', 'Ctrl + C / X / V'],
        ['添加图片到主题', '拖入图片 / Ctrl + V'],
        ['移动选择', '↑ ↓ ← →'],
        ['选择 / 抓手', 'V / H'],
        ['适应画布 / 原始大小', '1 / 0'],
        ['查找主题 / 打开文件', 'Ctrl + F / O'],
        ['专注模式 / 快捷键', 'F / ?'],
      ].map(([a, b]) => (
        <div className="row help-item" key={a}>
          {a}
          <kbd>{b}</kbd>
        </div>
      ))}
      <p className="hint mt-4">
        拖动画布平移，滚轮缩放。拖动主题中心至另一个主题，出现高亮后松开即可重新归属。Mac 可用 ⌘ 代替
        Ctrl。
      </p>
    </Modal>
  )
}
