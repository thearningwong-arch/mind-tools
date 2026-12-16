import { useEffect, useMemo, useRef, useState } from 'react'
import { useReactFlow } from '@xyflow/react'
import {
  ChevronDown,
  FilePlus2,
  CornerLeftUp,
  CloudCheck,
  FolderOpen,
  Undo2,
  Redo2,
  Search,
  Moon,
  Sun,
  Download,
  MousePointer2,
  Hand,
  Type,
  Smile,
  PanelRightOpen,
  FileJson,
  FileImage,
  FileText,
  Image,
  ImagePlus,
  Trash2,
  Copy,
  Clipboard,
  UnfoldVertical,
  FoldVertical,
  Workflow,
  Check,
  CircleAlert,
  LoaderCircle,
  Waypoints,
  ListPlus,
  SquarePen,
  Network,
} from 'lucide-react'
import { flushSync } from 'react-dom'
import { DetailDialog } from './components/TopicTools'
import { Canvas } from './components/Canvas'
import { Inspector, IconPicker } from './components/Inspector'
import { Files, Find, Shortcuts, summaryShortcut } from './components/Dialogs'
import { ExportDialog, exportJson, exportMarkdown, saveDocument } from './export/Dialog'
import { layout } from './core/layout'
import { attachImage, chooseImage } from './core/attach'
import { verifyImage } from './core/image'
import { importMap } from './core/model'
import {
  useMind,
  get,
  set,
  notify,
  history,
  insert,
  copyBranch,
  pasteBranch,
  select,
  selectedTopic,
  erase,
  toggle,
  change,
  patchTopic,
  openFile,
  switchLayout,
  newDocument,
  insertParent,
  duplicate,
  frame,
  beginRelation,
  summarize,
  reorder,
  chooseMark,
} from './core/store'

type Popup = 'files' | 'search' | 'help' | 'export' | 'pdf' | 'png' | 'svg' | 'icons' | 'context' | null
export default function App() {
  const { doc, ready, save, past, future, dark, mode, panel, toast } = useMind()
  const rf = useReactFlow()
  const [popup, pop] = useState<Popup>(null),
    [zen, setZen] = useState(false)
  const [pos, place] = useState([0, 0]),
    file = useRef<HTMLInputElement>(null)
  const scene = useMemo(() => layout(doc, dark), [doc, dark])
  const close = () => pop(null)
  const menu = popup === 'export' || popup === 'icons' || popup === 'context'
  const folded = doc.topics.some((t) => t.collapsed)
  const status = get().editing ? '编辑中' : { idle: '已保存', busy: '保存中', error: '保存失败' }[save]
  const saveJSON = () => {
    exportJson(get().doc)
    close()
  }
  const edit = () => select(selectedTopic().id, true)
  function collapse() {
    const parents = new Set(doc.topics.map((t) => t.parent))
    change({
      topics: doc.topics.map((t) => ({ ...t, collapsed: !folded && !!t.parent && parents.has(t.id) })),
    })
    select(null)
  }
  useEffect(() => {
    document.title = doc.name + ' · Mind Lite'
  }, [doc.name])
  useEffect(() => {
    const editable = (target: EventTarget | null) =>
      target instanceof Element && !!target.closest('input,textarea,select,[contenteditable]')
    const paste = (e: ClipboardEvent) => {
      if (!editable(e.target) && !popup && !get().dialog) {
        e.preventDefault()
        const image = Array.from(e.clipboardData?.files ?? []).find((f) => f.type.startsWith('image/'))
        if (image) return void attachImage(image)
        pasteBranch(e.clipboardData?.getData('text/plain'))
      }
    }
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      const { dialog, selected, mark, connecting } = get()
      if (e.isComposing || e.keyCode === 229) {
        if (!popup && !dialog && selected && !editable(e.target) && !get().editing)
          flushSync(() => select(selected, true, ''))
        return
      }
      const k = e.key.toLowerCase(),
        cmd = e.metaKey || e.ctrlKey
      if (k === 'escape' && !get().editing) {
        if (dialog) set({ dialog: null })
        else if (popup) close()
        else if (connecting) set({ connecting: null })
        else if (mark) select(null)
        else if (zen) setZen(false)
        else {
          select(null)
          set({ mode: 'select' })
        }
        return
      }
      if (popup || dialog || editable(e.target) || !get().ready) return
      const act = (f: () => void) => {
        e.preventDefault()
        f()
      }
      if (e.altKey) {
        if (!cmd && selected && (k === 'arrowup' || k === 'arrowdown'))
          act(() => reorder(k === 'arrowup' ? -1 : 1))
        return
      }
      if (cmd) {
        if ('Ctrl+' + (e.shiftKey ? 'Shift+' : '') + k.toUpperCase() === summaryShortcut())
          return act(summarize)
        if (e.shiftKey) {
          if (k === 'r') return act(beginRelation)
          if (k === 'b') return act(frame)
          if (k === 'n') return act(() => set({ dialog: 'note' }))
        }
        switch (k) {
          case 'n':
            return act(newDocument)
          case 'k':
            return act(() => set({ dialog: 'link' }))
          case 'd':
            return act(duplicate)
          case 'enter':
            return act(insertParent)
          case 'delete':
          case 'backspace':
            return act(() => erase(true))
          case 'z':
            return act(() => history(e.shiftKey))
          case 'y':
            return act(() => history(true))
          case 'c':
            return act(copyBranch)
          case 'x':
            return act(() => {
              if (selectedTopic() !== get().doc.topics[0]) {
                copyBranch()
                erase()
              }
            })
          case 'f':
            return act(() => pop('search'))
          case 'o':
            return act(() => pop('files'))
          case 's':
            return act(saveDocument)
          case '/':
            return act(() => toggle(selectedTopic()))
          default:
            return
        }
      }
      if (e.target instanceof HTMLButtonElement && ['enter', ' '].includes(k)) return
      if (mark && [' ', 'f2', 'enter'].includes(k)) return act(() => chooseMark(mark, true))
      if (selected && e.key.length === 1 && k !== ' ' && get().mode === 'select')
        return act(() => select(selected, true, e.key))
      switch (k) {
        case 'tab':
          return act(() => insert())
        case 'enter':
          return act(() => insert(true, undefined, e.shiftKey))
        case ' ':
        case 'f2':
          return act(edit)
        case 'delete':
        case 'backspace':
          return act(erase)
        case '?':
          return act(() => pop('help'))
        case 'f':
          return act(() => setZen(!zen))
        case 'v':
        case 'h':
          return act(() => set({ mode: k === 'v' ? 'select' : 'pan' }))
        case '1':
          return act(() => set({ fit: get().fit + 1 }))
        case '0':
          return act(() => rf.zoomTo(1))
        case 'arrowleft':
        case 'arrowright':
        case 'arrowup':
        case 'arrowdown':
          return act(() => {
            const here = scene.boxes.find((b) => b.topic.id === get().selected) ?? scene.boxes[0]
            const vertical = k === 'arrowup' || k === 'arrowdown',
              sign = k === 'arrowup' || k === 'arrowleft' ? -1 : 1
            let best = Infinity,
              key = here.topic.id
            scene.boxes.forEach((b) => {
              const x = b.x - here.x + (b.w - here.w) / 2,
                y = b.y - here.y + (b.h - here.h) / 2
              const dist = (vertical ? y : x) * sign,
                score = dist + Math.abs(vertical ? x : y) * 2
              if (dist > 1 && score < best) {
                best = score
                key = b.topic.id
              }
            })
            select(key)
          })
      }
    }
    window.addEventListener('keydown', key)
    window.addEventListener('paste', paste)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('paste', paste)
    }
  }, [popup, zen, rf, scene])
  if (!ready) return <div className="grid h-screen place-items-center">正在打开本地导图…</div>
  return (
    <div
      className={'app flex flex-col ' + (dark ? 'dark' : '')}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) e.preventDefault()
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        if (popup || get().dialog || !(e.target instanceof Element) || !e.target.closest('.canvas'))
          return
        if (e.dataTransfer.files.length !== 1) return notify('请一次添加一张图片')
        const key = e.target.closest<HTMLElement>('[data-topic]')?.dataset.topic
        void attachImage(e.dataTransfer.files[0], key)
      }}
      onClick={(e) => {
        if (e.target instanceof Element) e.target.closest('button')?.blur()
      }}
    >
      {!zen && (
        <header className="topbar flex items-center shrink-0">
          <div className="brand flex items-center gap-2.5">
            <img
              src={document.querySelector<HTMLLinkElement>('link[rel=icon]')!.href}
              width={32}
              alt=""
            />
            <span>Mind Lite</span>
          </div>
          <i />
          <button className="btn" title="新建导图 (Ctrl+N)" onClick={newDocument}>
            <FilePlus2 />
          </button>
          <button
            title="我的导图 (Ctrl+O)"
            className="filename flex items-center min-w-0"
            onClick={() => pop('files')}
          >
            <FolderOpen size={18} />
            <span className="truncate">{doc.name}</span>
            <ChevronDown size={15} />
          </button>
          <div
            className={'save-status flex items-center gap-1.5 ' + save}
            title="保存在当前设备的本地数据库"
          >
            {save === 'idle' ? (
              <CloudCheck size={17} />
            ) : save === 'busy' ? (
              <LoaderCircle className="animate-spin" size={16} />
            ) : (
              <CircleAlert size={16} />
            )}
            {status}
          </div>
          <div className="top-actions flex items-center ml-auto">
            <button
              className="btn"
              title="撤销 (Ctrl+Z)"
              disabled={!past.length}
              onClick={() => history()}
            >
              <Undo2 />
            </button>
            <button
              className="btn"
              title="重做 (Ctrl+Shift+Z)"
              disabled={!future.length}
              onClick={() => history(true)}
            >
              <Redo2 />
            </button>
            <i />
            <button className="btn" title="查找主题与替换 (Ctrl+F)" onClick={() => pop('search')}>
              <Search />
            </button>
            <button
              className="btn"
              title={dark ? '浅色模式' : '深色模式'}
              onClick={() => {
                set({ dark: !dark })
                localStorage.setItem('theme', dark ? 'light' : 'dark')
              }}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <button className="primary export" onClick={() => pop('export')}>
              <Download />
              <span>导出</span>
              <ChevronDown size={14} />
            </button>
          </div>
        </header>
      )}
      <div className="flex flex-1 min-h-0 relative">
        <Canvas
          scene={scene}
          zen={zen}
          setZen={setZen}
          help={() => pop('help')}
          context={(x, y) => {
            place([x, y])
            pop('context')
          }}
        />
        {!zen && (
          <>
            <div className="toolstrip surface flex flex-col items-center">
              <button
                title="选择 (V)"
                className={mode === 'select' ? 'active' : ''}
                onClick={() => set({ mode: 'select' })}
              >
                <MousePointer2 fill={mode === 'select' ? 'currentColor' : 'none'} />
              </button>
              <button
                title="抓手 (H)"
                className={mode === 'pan' ? 'active' : ''}
                onClick={() => set({ mode: 'pan' })}
              >
                <Hand />
              </button>
              <i />
              <button title="添加子主题 (Tab)" onClick={() => insert()}>
                <Workflow />
              </button>
              <button title="添加同级主题 (Enter)" onClick={() => insert(true)}>
                <ListPlus />
              </button>
              <button title="编辑文字 (F2)" onClick={edit}>
                <Type />
              </button>
              <button title={selectedTopic().image ? '替换图片' : '添加图片'} onClick={chooseImage}>
                <ImagePlus />
              </button>
              <button title="主题图标" onClick={() => pop('icons')}>
                <Smile />
              </button>
              <i />
              <button title={folded ? '展开全部' : '折叠全部'} onClick={collapse}>
                {folded ? <UnfoldVertical /> : <FoldVertical />}
              </button>
              <button
                title="自动布局"
                onClick={() => {
                  switchLayout(doc.layout)
                  notify('已自动整理布局')
                }}
              >
                <Network />
              </button>
            </div>
            {panel ? (
              <Inspector scene={scene} />
            ) : (
              <button
                className="surface open-panel btn"
                title="展开属性面板"
                onClick={() => set({ panel: get().selected ? 'style' : 'canvas' })}
              >
                <PanelRightOpen />
              </button>
            )}
          </>
        )}
      </div>
      {menu && (
        <div
          className="dismiss"
          onClick={close}
          onContextMenu={(e) => {
            e.preventDefault()
            close()
          }}
        />
      )}
      {popup === 'export' && (
        <div className="menu export-menu surface">
          <button onClick={() => pop('pdf')}>
            <FileText />
            PDF 文档<small>矢量</small>
          </button>
          <button onClick={() => pop('png')}>
            <Image />
            PNG 图片<small>高清</small>
          </button>
          <button onClick={() => pop('svg')}>
            <FileImage />
            SVG 图片<small>矢量</small>
          </button>
          <hr />
          <button
            onClick={() => {
              exportMarkdown(get().doc)
              close()
            }}
          >
            <FileText />
            Markdown<small>.md</small>
          </button>
          <button onClick={saveJSON}>
            <FileJson />
            JSON 源文件
          </button>
        </div>
      )}
      {popup === 'icons' && (
        <div className="menu icon-menu surface">
          <IconPicker
            choose={(icon) => {
              patchTopic(selectedTopic().id, { icon })
              close()
            }}
          />
          <button
            onClick={() => {
              patchTopic(selectedTopic().id, { icon: undefined })
              close()
            }}
          >
            移除图标
          </button>
        </div>
      )}
      {popup === 'context' && (
        <div
          className="menu surface"
          style={{
            left: Math.min(innerWidth - 255, pos[0]),
            top: Math.max(6, Math.min(innerHeight - 535, pos[1])),
            maxHeight: '96dvh',
            overflowY: 'auto',
          }}
          onClick={close}
        >
          <button onClick={edit}>
            <SquarePen />
            编辑主题<small>F2</small>
          </button>
          <button onClick={() => insert()}>
            <Waypoints />
            添加子主题<small>Tab</small>
          </button>
          <button onClick={() => insert(true)}>
            <ListPlus />
            添加同级主题<small>Enter</small>
          </button>
          <button onClick={() => insert(true, undefined, true)}>
            <ListPlus />
            在前面添加<small>Shift+Enter</small>
          </button>
          <button onClick={insertParent}>
            <CornerLeftUp />
            插入父主题<small>Ctrl+Enter</small>
          </button>
          <button onClick={chooseImage}>
            <ImagePlus />
            {selectedTopic().image ? '替换图片' : '添加图片'}
          </button>
          {selectedTopic().image && (
            <button onClick={() => patchTopic(selectedTopic().id, { image: undefined })}>
              <Trash2 />
              移除图片
            </button>
          )}
          <button onClick={() => toggle(selectedTopic())}>
            <FoldVertical />
            折叠 / 展开
          </button>
          <hr />
          <button onClick={copyBranch}>
            <Copy />
            复制
          </button>
          <button onClick={() => pasteBranch()}>
            <Clipboard />
            粘贴分支
          </button>
          <button onClick={duplicate}>
            <Copy />
            创建副本<small>Ctrl+D</small>
          </button>
          <button onClick={() => erase(true)}>
            <Trash2 />
            仅删除主题<small>Ctrl+Del</small>
          </button>
          <button onClick={() => erase()}>
            <Trash2 />
            删除分支
          </button>
        </div>
      )}
      {popup === 'files' && <Files close={close} load={() => file.current?.click()} />}
      <input
        hidden
        type="file"
        ref={file}
        accept=".json,application/json"
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f)
            try {
              const imported = importMap(await f.text())
              for (const t of imported.topics) if (t.image) await verifyImage(t.image)
              openFile(imported, true)
              close()
              notify('已导入导图')
            } catch {
              notify('导入失败，请检查 Mind Lite JSON 文件')
            }
        }}
      />
      {get().dialog && <DetailDialog />}
      {popup === 'search' && <Find close={close} />}
      {popup === 'help' && <Shortcuts close={close} />}
      {(popup === 'pdf' || popup === 'svg' || popup === 'png') && (
        <ExportDialog format={popup} scene={scene} close={close} />
      )}
      {toast && (
        <div role="status" className="toast flex items-center gap-2">
          <Check size={16} />
          {toast}
        </div>
      )}
    </div>
  )
}
