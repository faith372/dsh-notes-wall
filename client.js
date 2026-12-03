/**
 * Notes Wall — Client half.
 *
 * Renders the sticky-note wall into the Harness main column and its entry in
 * the left sidebar panel list. Notes live in the Host half (see index.js);
 * this module only talks to `/plugin/notes-wall`.
 */
window.__ModuleLoader__.load({
  id: '@local/notes-wall',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const PANE_ID = 'notes-wall';
    const NS = 'notes-wall';
    const API = '/plugin/notes-wall';
    const COLORS = ['yellow', 'mint', 'sky', 'rose', 'lilac', 'sand'];
    /** Manual note geometry; the Host clamps to the same bounds. */
    const DEFAULT_WIDTH = 232;
    const MIN_WIDTH = 150;
    const MAX_WIDTH = 720;
    const MIN_HEIGHT = 60;
    const MAX_HEIGHT = 960;
    /** Per-note text formatting bounds, mirrored by the Host. */
    const MIN_FONT_SIZE = 11;
    const MAX_FONT_SIZE = 28;
    const DEFAULT_FONT_SIZE = 15;

    const DICT = {
      en: {
        'pane.title': 'Notes Wall',
        'pane.unit': 'notes',
        'composer.placeholder': 'Jot down an idea while it is fresh…',
        'composer.hint': 'Ctrl + Enter to post',
        'composer.submit': 'Pin it up',
        'composer.color': 'Note colour',
        'search.placeholder': 'Search notes',
        'loading': 'Loading the wall…',
        'empty.title': 'Your wall is empty',
        'empty.body': 'Write down the first idea and it will wait here for you.',
        'empty.noMatch': 'No matching note',
        'empty.noMatchBody': 'Try another word.',
        'note.pinned': 'Pinned',
        'note.pin': 'Pin to top',
        'note.unpin': 'Unpin',
        'note.delete': 'Delete note',
        'note.deleteConfirm': 'Delete?',
        'note.edit': 'Edit note',
        'note.save': 'Save',
        'note.cancel': 'Cancel',
        'error.title': 'The wall did not load',
        'error.body': 'The Notes Wall service answered with an error.',
        'error.retry': 'Retry',
        'error.noteText': 'A note needs some text.',
        'error.noteNotFound': 'That note is gone already.',
        'error.tooMany': 'The wall is full. Remove a few notes first.',
        'error.localOnly': 'The Notes Wall only works in a browser on the machine running DSH.',
        'error.generic': 'The action failed',
        'color.yellow': 'Sunshine',
        'color.mint': 'Mint',
        'color.sky': 'Sky',
        'color.rose': 'Rose',
        'color.lilac': 'Lilac',
        'color.sand': 'Sand',
        'color.random': 'Random',
        'note.resize': 'Drag to resize · double-click to reset',
        'format.toggle': 'Text style',
        'format.bold': 'Bold',
        'format.italic': 'Italic',
        'format.underline': 'Underline',
        'format.strike': 'Strikethrough',
        'format.sizeDown': 'Smaller text',
        'format.sizeUp': 'Larger text',
        'error.invalidSize': 'That size is not allowed.',
      },
      zh: {
        'pane.title': '便签墙',
        'pane.unit': '条',
        'composer.placeholder': '趁灵感还在，先记下来…',
        'composer.hint': 'Ctrl + Enter 贴上去',
        'composer.submit': '贴到墙上',
        'composer.color': '便签颜色',
        'search.placeholder': '搜索便签',
        'loading': '正在加载便签墙…',
        'empty.title': '墙上还空着',
        'empty.body': '写下第一条灵感，它就替你记着。',
        'empty.noMatch': '没有匹配的便签',
        'empty.noMatchBody': '换个关键词试试。',
        'note.pinned': '已置顶',
        'note.pin': '置顶',
        'note.unpin': '取消置顶',
        'note.delete': '删除便签',
        'note.deleteConfirm': '确认删除？',
        'note.edit': '编辑便签',
        'note.save': '保存',
        'note.cancel': '取消',
        'error.title': '便签墙没有加载出来',
        'error.body': '便签墙服务返回了错误。',
        'error.retry': '重试',
        'error.noteText': '便签内容不能为空。',
        'error.noteNotFound': '这条便签已经不存在了。',
        'error.tooMany': '便签太多了，先清理几条吧。',
        'error.localOnly': '便签墙只支持在运行 DSH 的本机浏览器中使用。',
        'error.generic': '操作失败',
        'color.yellow': '暖黄',
        'color.mint': '薄荷',
        'color.sky': '天蓝',
        'color.rose': '玫粉',
        'color.lilac': '丁香',
        'color.sand': '沙色',
        'color.random': '随机',
        'note.resize': '拖动调整大小 · 双击恢复自动',
        'format.toggle': '文字样式',
        'format.bold': '加粗',
        'format.italic': '斜体',
        'format.underline': '下划线',
        'format.strike': '删除线',
        'format.sizeDown': '减小字号',
        'format.sizeUp': '增大字号',
        'error.invalidSize': '这个尺寸不被允许。',
      },
    };

    /** Filled in by `apply`; components read through it so a locale switch is picked up. */
    const bridge = {
      translate: (key) => key,
      subscribe: () => () => {},
    };

    function T(key) {
      const value = bridge.translate(key);
      return typeof value === 'string' ? value : key;
    }

    /** Pick a palette colour for a fresh note, avoiding the one just used. */
    function randomColor(avoid) {
      const pool = COLORS.length > 1 && COLORS.includes(avoid) ? COLORS.filter((color) => color !== avoid) : COLORS;
      return pool[Math.floor(Math.random() * pool.length)] ?? COLORS[0];
    }

    /** Keep one dragged dimension inside the shared bounds. */
    function clampSize(value, min, max) {
      return Math.min(max, Math.max(min, Math.round(value)));
    }

    /** A note's text format, filled with defaults for notes stored before formatting. */
    function formatOf(note) {
      const source = note !== null && typeof note === 'object' && note.format !== null && typeof note.format === 'object' ? note.format : {};
      const size = Number(source.size);
      return {
        size: Number.isFinite(size) ? clampSize(size, MIN_FONT_SIZE, MAX_FONT_SIZE) : DEFAULT_FONT_SIZE,
        bold: source.bold === true,
        italic: source.italic === true,
        underline: source.underline === true,
        strike: source.strike === true,
      };
    }

    /** Inline style for one note's whole-text run. */
    function textStyleOf(format) {
      const style = { fontSize: `${format.size}px` };
      if (format.bold) style.fontWeight = 700;
      if (format.italic) style.fontStyle = 'italic';
      const decorations = [];
      if (format.underline) decorations.push('underline');
      if (format.strike) decorations.push('line-through');
      if (decorations.length > 0) style.textDecoration = decorations.join(' ');
      return style;
    }


    async function unwrap(response) {
      let payload = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok) {
        const code = payload !== null && typeof payload.error === 'string' ? payload.error : `http-${response.status}`;
        throw new Error(code);
      }
      return payload !== null && typeof payload === 'object' ? payload : {};
    }

    function apiGet(path) {
      return fetch(API + path, {
        method: 'GET',
        credentials: 'same-origin',
        headers: { accept: 'application/json' },
      }).then(unwrap);
    }

    function apiPost(path, body) {
      return fetch(API + path, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }).then(unwrap);
    }

    function describeError(error) {
      const code = error instanceof Error ? error.message : String(error);
      if (code === 'note-text-empty' || code === 'note-text-too-long') return T('error.noteText');
      if (code === 'note-not-found') return T('error.noteNotFound');
      if (code === 'too-many-notes' || code === 'payload-too-large') return T('error.tooMany');
      if (code === 'invalid-size') return T('error.invalidSize');
      if (code === 'local-only') return T('error.localOnly');
      if (code === 'cross-origin' || code === 'unsupported-media-type') return T('error.localOnly');
      return `${T('error.generic')} (${code})`;
    }

    function pad(value) {
      return value < 10 ? `0${value}` : String(value);
    }

    function formatStamp(value) {
      const stamp = new Date(Number.isFinite(value) ? value : Date.now());
      const now = new Date();
      const time = `${pad(stamp.getHours())}:${pad(stamp.getMinutes())}`;
      const sameDay =
        stamp.getFullYear() === now.getFullYear() &&
        stamp.getMonth() === now.getMonth() &&
        stamp.getDate() === now.getDate();
      if (sameDay) return time;
      return `${stamp.getFullYear()}-${pad(stamp.getMonth() + 1)}-${pad(stamp.getDate())} ${time}`;
    }

    function useLocaleRevision() {
      const [, force] = React.useState(0);
      React.useEffect(() => bridge.subscribe(() => force((value) => value + 1)), []);
    }

    /** Sidebar entry glyph; the sidebar owns the button, label and hit area. */
    function NotesIcon(props) {
      const size = props !== null && typeof props === 'object' && Number.isFinite(props.size) ? props.size : 20;
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': 'true',
          focusable: 'false',
          style: { display: 'block' },
        },
        h('path', { d: 'M5.25 4.75h11L19.75 8.5v10.75H5.25z' }),
        h('path', { d: 'M16.25 4.75v3.75h3.5' }),
        h('path', { d: 'M8.25 11.75h8.5' }),
        h('path', { d: 'M8.25 15.25h5.5' }),
      );
    }

    function PinIcon(props) {
      const filled = props !== null && typeof props === 'object' && props.filled === true;
      return h(
        'svg',
        {
          width: 18,
          height: 18,
          viewBox: '0 0 24 24',
          fill: filled ? 'currentColor' : 'none',
          stroke: 'currentColor',
          strokeWidth: 1.7,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': 'true',
          focusable: 'false',
          style: { display: 'block' },
        },
        h('path', { d: 'M9 4h6l-1 5 3 3H7l3-3z' }),
        h('path', { d: 'M12 12v8' }),
      );
    }

    function TrashIcon() {
      return h(
        'svg',
        {
          width: 18,
          height: 18,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.7,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': 'true',
          focusable: 'false',
          style: { display: 'block' },
        },
        h('path', { d: 'M5 7h14' }),
        h('path', { d: 'M10 7V5.5h4V7' }),
        h('path', { d: 'M6.5 7l.8 11.5h9.4L17.5 7' }),
        h('path', { d: 'M10.5 10.5v5M13.5 10.5v5' }),
      );
    }

    /** The random-colour swatch glyph. */
    function DiceIcon() {
      return h(
        'svg',
        {
          width: 11,
          height: 11,
          viewBox: '0 0 24 24',
          'aria-hidden': 'true',
          focusable: 'false',
          style: { display: 'block' },
        },
        h('rect', {
          x: 3,
          y: 3,
          width: 18,
          height: 18,
          rx: 5,
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 2.6,
        }),
        h('circle', { cx: 8.4, cy: 8.4, r: 1.9, fill: 'currentColor' }),
        h('circle', { cx: 15.6, cy: 8.4, r: 1.9, fill: 'currentColor' }),
        h('circle', { cx: 8.4, cy: 15.6, r: 1.9, fill: 'currentColor' }),
        h('circle', { cx: 15.6, cy: 15.6, r: 1.9, fill: 'currentColor' }),
      );
    }

    function NotesPage() {
      useLocaleRevision();
      const [notes, setNotes] = React.useState([]);
      const [status, setStatus] = React.useState('loading');
      const [error, setError] = React.useState('');
      const [busy, setBusy] = React.useState(false);
      const [draft, setDraft] = React.useState('');
      const [draftColor, setDraftColor] = React.useState('random');
      const [query, setQuery] = React.useState('');
      const [editingId, setEditingId] = React.useState('');
      const [editText, setEditText] = React.useState('');
      const [pendingDelete, setPendingDelete] = React.useState('');
      const [formattingId, setFormattingId] = React.useState('');
      const [sizes, setSizes] = React.useState({});
      const [dragging, setDragging] = React.useState(false);
      const dragRef = React.useRef(null);
      const composerRef = React.useRef(null);

      const load = React.useCallback(function loadWall() {
        setStatus('loading');
        setError('');
        apiGet('/state')
          .then((data) => {
            setNotes(Array.isArray(data.notes) ? data.notes : []);
            setStatus('ready');
          })
          .catch((failure) => {
            setError(describeError(failure));
            setStatus('error');
          });
      }, []);

      React.useEffect(() => {
        load();
      }, [load]);

      React.useEffect(() => {
        if (composerRef.current !== null) composerRef.current.focus();
      }, []);

      React.useEffect(() => {
        if (pendingDelete === '') return undefined;
        const timer = window.setTimeout(() => setPendingDelete(''), 4000);
        return () => window.clearTimeout(timer);
      }, [pendingDelete]);

      function runOp(op) {
        setBusy(true);
        setError('');
        return apiPost('/op', op)
          .then((data) => {
            if (Array.isArray(data.notes)) setNotes(data.notes);
            return true;
          })
          .catch((failure) => {
            setError(describeError(failure));
            return false;
          })
          .then((ok) => {
            setBusy(false);
            return ok;
          });
      }

      function submitDraft() {
        const text = draft.trim();
        if (text === '' || busy) return;
        // 'random' resolves here, once per note, so the wall fills with mixed colours.
        const color =
          draftColor === 'random' ? randomColor(notes[0] === undefined ? undefined : notes[0].color) : draftColor;
        runOp({ type: 'create', text, color }).then((ok) => {
          if (!ok) return;
          setDraft('');
          if (composerRef.current !== null) composerRef.current.focus();
        });
      }

      function beginEdit(note) {
        setEditingId(note.id);
        setEditText(note.text);
      }

      function commitEdit(note) {
        if (editingId !== note.id) return;
        const text = editText.trim();
        setEditingId('');
        if (text === '' || text === note.text) return;
        runOp({ type: 'update', id: note.id, text });
      }

      function togglePin(note) {
        runOp({ type: 'update', id: note.id, pinned: note.pinned !== true });
      }

      /** Send the whole format record so the Host never has to guess a merge. */
      function applyFormat(note, patch) {
        const next = { ...formatOf(note), ...patch };
        runOp({ type: 'update', id: note.id, format: next });
      }

      function removeNote(note) {
        if (pendingDelete !== note.id) {
          setPendingDelete(note.id);
          return;
        }
        setPendingDelete('');
        runOp({ type: 'delete', id: note.id });
      }

      /** Drop a live drag preview once the persisted size has landed. */
      function clearSize(id) {
        setSizes((current) => {
          if (!(id in current)) return current;
          const next = { ...current };
          delete next[id];
          return next;
        });
      }

      function beginResize(event, note) {
        if (typeof event.button === 'number' && event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        const element = event.currentTarget === null ? null : event.currentTarget.parentElement;
        const startWidth = element === null ? DEFAULT_WIDTH : element.offsetWidth;
        const startHeight = element === null ? MIN_HEIGHT : element.offsetHeight;
        dragRef.current = {
          id: note.id,
          startX: event.clientX,
          startY: event.clientY,
          startWidth,
          startHeight,
          width: startWidth,
          height: startHeight,
          moved: false,
        };
        setDragging(true);
      }

      function resetSize(event, note) {
        event.preventDefault();
        event.stopPropagation();
        clearSize(note.id);
        runOp({ type: 'update', id: note.id, width: null, height: null });
      }

      React.useEffect(() => {
        if (!dragging) return undefined;
        function handleMove(event) {
          const drag = dragRef.current;
          if (drag === null) return;
          const width = clampSize(drag.startWidth + (event.clientX - drag.startX), MIN_WIDTH, MAX_WIDTH);
          const height = clampSize(drag.startHeight + (event.clientY - drag.startY), MIN_HEIGHT, MAX_HEIGHT);
          if (Math.abs(event.clientX - drag.startX) > 2 || Math.abs(event.clientY - drag.startY) > 2) {
            drag.moved = true;
          }
          drag.width = width;
          drag.height = height;
          setSizes((current) => ({ ...current, [drag.id]: { width, height } }));
        }
        function handleUp() {
          const drag = dragRef.current;
          dragRef.current = null;
          setDragging(false);
          if (drag === null) return;
          if (!drag.moved) {
            clearSize(drag.id);
            return;
          }
          runOp({ type: 'update', id: drag.id, width: drag.width, height: drag.height }).then(() =>
            clearSize(drag.id),
          );
        }
        window.addEventListener('pointermove', handleMove);
        window.addEventListener('pointerup', handleUp);
        window.addEventListener('pointercancel', handleUp);
        return () => {
          window.removeEventListener('pointermove', handleMove);
          window.removeEventListener('pointerup', handleUp);
          window.removeEventListener('pointercancel', handleUp);
        };
      }, [dragging]);

      const sorted = React.useMemo(() => {
        const needle = query.trim().toLowerCase();
        const matched =
          needle === ''
            ? notes
            : notes.filter((note) => String(note.text).toLowerCase().includes(needle));
        return matched.slice().sort((left, right) => {
          const leftPinned = left.pinned === true ? 1 : 0;
          const rightPinned = right.pinned === true ? 1 : 0;
          if (leftPinned !== rightPinned) return rightPinned - leftPinned;
          return (Number(right.updatedAt) || 0) - (Number(left.updatedAt) || 0);
        });
      }, [notes, query]);

      function renderNote(note) {
        const editing = editingId === note.id;
        const confirming = pendingDelete === note.id;
        const formatting = formattingId === note.id;
        const format = formatOf(note);
        const live = sizes[note.id];
        const sizedWidth = live === undefined ? note.width ?? null : live.width;
        const sizedHeight = live === undefined ? note.height ?? null : live.height;
        const sizeStyle = {};
        if (sizedWidth !== null) sizeStyle.width = `${Math.round(sizedWidth)}px`;
        if (sizedHeight !== null) sizeStyle.height = `${Math.round(sizedHeight)}px`;
        return h(
          'article',
          {
            key: note.id,
            className: 'dsw-notes-wall__note',
            'data-color': note.color,
            'data-pinned': note.pinned === true ? 'true' : 'false',
            'data-sized': sizedWidth !== null || sizedHeight !== null ? 'true' : 'false',
            style: sizeStyle,
          },
          editing
            ? h('textarea', {
                className: 'dsw-notes-wall__note-editor',
                value: editText,
                autoFocus: true,
                style: textStyleOf(format),
                'aria-label': T('note.edit'),
                onChange: (event) => setEditText(event.target.value),
                onBlur: () => commitEdit(note),
                onKeyDown: (event) => {
                  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                    event.preventDefault();
                    commitEdit(note);
                    return;
                  }
                  if (event.key === 'Escape') {
                    event.preventDefault();
                    setEditingId('');
                  }
                },
              })
            : h(
                'div',
                {
                  className: 'dsw-notes-wall__note-text',
                  role: 'button',
                  tabIndex: 0,
                  style: textStyleOf(format),
                  title: T('note.edit'),
                  onClick: () => beginEdit(note),
                  onKeyDown: (event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      beginEdit(note);
                    }
                  },
                },
                note.text,
              ),
          formatting
            ? h(
                'div',
                { className: 'dsw-notes-wall__format' },
                h(
                  'div',
                  { className: 'dsw-notes-wall__format-row' },
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'dsw-notes-wall__format-btn',
                      'aria-label': T('format.sizeDown'),
                      title: T('format.sizeDown'),
                      onMouseDown: (event) => event.preventDefault(),
                      onClick: () => applyFormat(note, { size: format.size - 1 }),
                    },
                    h('span', { style: { fontSize: '11px' } }, 'A−'),
                  ),
                  h('span', { className: 'dsw-notes-wall__format-size' }, `${format.size}`),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'dsw-notes-wall__format-btn',
                      'aria-label': T('format.sizeUp'),
                      title: T('format.sizeUp'),
                      onMouseDown: (event) => event.preventDefault(),
                      onClick: () => applyFormat(note, { size: format.size + 1 }),
                    },
                    h('span', { style: { fontSize: '17px' } }, 'A+'),
                  ),
                ),
                h(
                  'div',
                  { className: 'dsw-notes-wall__format-row' },
                  [
                    ['bold', 'B', { fontWeight: 700 }, '14px'],
                    ['italic', 'I', { fontStyle: 'italic' }, '14px'],
                    ['underline', 'U', { textDecoration: 'underline' }, '14px'],
                    ['strike', 'S', { textDecoration: 'line-through' }, '14px'],
                  ].map(([flag, label, glyphStyle, glyphSize]) =>
                    h(
                      'button',
                      {
                        key: flag,
                        type: 'button',
                        className:
                          'dsw-notes-wall__format-btn dsw-notes-wall__format-btn--flag' +
                          (format[flag] ? ' is-active' : ''),
                        'aria-pressed': format[flag],
                        'aria-label': T(`format.${flag}`),
                        title: T(`format.${flag}`),
                        onClick: () => applyFormat(note, { [flag]: format[flag] !== true }),
                      },
                      h('span', { style: { ...glyphStyle, fontSize: glyphSize } }, label),
                    ),
                  ),
                ),
              )
            : null,
          h(
            'div',
            { className: 'dsw-notes-wall__note-footer' },
            h(
              'span',
              { className: 'dsw-notes-wall__stamp' },
              note.pinned === true
                ? h(
                    'span',
                    {
                      className: 'dsw-notes-wall__pinned-mark',
                      title: T('note.pinned'),
                      'aria-label': T('note.pinned'),
                    },
                    h(PinIcon, { filled: true }),
                  )
                : null,
              h('span', { className: 'dsw-notes-wall__time' }, formatStamp(note.updatedAt)),
            ),
            editing
              ? h(
                  'div',
                  { className: 'dsw-notes-wall__note-actions dsw-notes-wall__note-actions--static' },
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'dsw-notes-wall__btn dsw-notes-wall__btn--small',
                      onMouseDown: (event) => event.preventDefault(),
                      onClick: () => commitEdit(note),
                    },
                    T('note.save'),
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'dsw-notes-wall__btn dsw-notes-wall__btn--small',
                      onMouseDown: (event) => event.preventDefault(),
                      onClick: () => setEditingId(''),
                    },
                    T('note.cancel'),
                  ),
                )
              : h(
                  'div',
                  { className: 'dsw-notes-wall__note-actions' },
                  h(
                    'button',
                    {
                      type: 'button',
                      className:
                        'dsw-notes-wall__icon-btn dsw-notes-wall__icon-btn--aa' + (formatting ? ' is-active' : ''),
                      'aria-pressed': formatting,
                      'aria-label': T('format.toggle'),
                      title: T('format.toggle'),
                      onClick: () => setFormattingId(formatting ? '' : note.id),
                    },
                    h('span', { className: 'dsw-notes-wall__aa' }, 'Aa'),
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'dsw-notes-wall__icon-btn',
                      'aria-pressed': note.pinned === true,
                      'aria-label': note.pinned === true ? T('note.unpin') : T('note.pin'),
                      title: note.pinned === true ? T('note.unpin') : T('note.pin'),
                      onClick: () => togglePin(note),
                    },
                    h(PinIcon, { filled: note.pinned === true }),
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      className:
                        'dsw-notes-wall__icon-btn dsw-notes-wall__icon-btn--danger' +
                        (confirming ? ' is-confirming' : ''),
                      'aria-label': confirming ? T('note.deleteConfirm') : T('note.delete'),
                      title: confirming ? T('note.deleteConfirm') : T('note.delete'),
                      onClick: () => removeNote(note),
                    },
                    confirming
                      ? h('span', { className: 'dsw-notes-wall__confirm' }, T('note.deleteConfirm'))
                      : h(TrashIcon),
                  ),
                ),
          ),
          h('div', {
            className: 'dsw-notes-wall__resize',
            role: 'separator',
            'aria-label': T('note.resize'),
            title: T('note.resize'),
            onPointerDown: (event) => beginResize(event, note),
            onDoubleClick: (event) => resetSize(event, note),
            onClick: (event) => event.stopPropagation(),
          }),
        );
      }

      let body;
      if (status === 'loading') {
        body = h('p', { className: 'dsw-notes-wall__empty-text' }, T('loading'));
      } else if (status === 'error') {
        body = h(
          'div',
          { className: 'dsw-notes-wall__empty' },
          h('p', { className: 'dsw-notes-wall__empty-title' }, T('error.title')),
          h('p', { className: 'dsw-notes-wall__empty-text' }, error !== '' ? error : T('error.body')),
          h(
            'button',
            { type: 'button', className: 'dsw-notes-wall__btn', onClick: load },
            T('error.retry'),
          ),
        );
      } else if (sorted.length === 0) {
        body = h(
          'div',
          { className: 'dsw-notes-wall__empty' },
          h('div', { className: 'dsw-notes-wall__empty-art' }, h(NotesIcon, { size: 40 })),
          h(
            'p',
            { className: 'dsw-notes-wall__empty-title' },
            notes.length === 0 ? T('empty.title') : T('empty.noMatch'),
          ),
          h(
            'p',
            { className: 'dsw-notes-wall__empty-text' },
            notes.length === 0 ? T('empty.body') : T('empty.noMatchBody'),
          ),
        );
      } else {
        body = h('div', { className: 'dsw-notes-wall__grid' }, sorted.map(renderNote));
      }

      return h(
        'div',
        { className: 'dsw-notes-wall' },
        h('style', null, CSS),
        h(
          'header',
          { className: 'dsw-notes-wall__header' },
          h(
            'div',
            { className: 'dsw-notes-wall__title-row' },
            h('h1', { className: 'dsw-notes-wall__title' }, T('pane.title')),
            h('span', { className: 'dsw-notes-wall__count' }, `${notes.length} ${T('pane.unit')}`),
            notes.length > 0
              ? h('input', {
                  className: 'dsw-notes-wall__search',
                  type: 'search',
                  value: query,
                  placeholder: T('search.placeholder'),
                  'aria-label': T('search.placeholder'),
                  onChange: (event) => setQuery(event.target.value),
                })
              : null,
          ),
          h(
            'div',
            { className: 'dsw-notes-wall__composer' },
            h('textarea', {
              ref: composerRef,
              className: 'dsw-notes-wall__textarea',
              rows: 2,
              value: draft,
              placeholder: T('composer.placeholder'),
              'aria-label': T('composer.placeholder'),
              onChange: (event) => setDraft(event.target.value),
              onKeyDown: (event) => {
                if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                  event.preventDefault();
                  submitDraft();
                }
              },
            }),
            h(
              'div',
              { className: 'dsw-notes-wall__composer-bar' },
              h(
                'div',
                { className: 'dsw-notes-wall__swatches', role: 'group', 'aria-label': T('composer.color') },
                h(
                  'button',
                  {
                    type: 'button',
                    className:
                      'dsw-notes-wall__swatch dsw-notes-wall__swatch--random' +
                      (draftColor === 'random' ? ' is-active' : ''),
                    'aria-pressed': draftColor === 'random',
                    'aria-label': T('color.random'),
                    title: T('color.random'),
                    onClick: () => setDraftColor('random'),
                  },
                  h(DiceIcon),
                ),
                COLORS.map((color) =>
                  h('button', {
                    key: color,
                    type: 'button',
                    className:
                      'dsw-notes-wall__swatch' + (color === draftColor ? ' is-active' : ''),
                    'data-color': color,
                    'aria-pressed': color === draftColor,
                    'aria-label': T(`color.${color}`),
                    title: T(`color.${color}`),
                    onClick: () => setDraftColor(color),
                  }),
                ),
              ),
              h('span', { className: 'dsw-notes-wall__hint' }, T('composer.hint')),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dsw-notes-wall__btn dsw-notes-wall__btn--primary',
                  disabled: draft.trim() === '' || busy,
                  onClick: submitDraft,
                },
                T('composer.submit'),
              ),
            ),
          ),
        ),
        error !== '' && status !== 'error'
          ? h('div', { className: 'dsw-notes-wall__error', role: 'status' }, error)
          : null,
        h('div', { className: 'dsw-notes-wall__body' }, body),
      );
    }

    const CSS = `
.dsw-notes-wall { display: flex; flex-direction: column; height: 100%; min-height: 0; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font-size: 14.5px; line-height: 1.5; }
.dsw-notes-wall, .dsw-notes-wall * { box-sizing: border-box; }
.dsw-notes-wall__header { flex: 0 0 auto; display: flex; flex-direction: column; gap: 12px; padding: 18px 24px 12px; }
.dsw-notes-wall__title-row { display: flex; align-items: center; gap: 10px; min-height: 28px; }
.dsw-notes-wall__title { margin: 0; font-size: 19px; font-weight: 600; letter-spacing: 0.01em; }
.dsw-notes-wall__count { font-size: 13px; color: var(--dsw-alias-label-secondary); }
.dsw-notes-wall__search { margin-left: auto; width: 210px; height: 32px; padding: 0 11px; font: inherit; font-size: 14px; color: inherit; background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; outline: none; }
.dsw-notes-wall__search:focus { border-color: var(--dsw-alias-brand-primary); }
.dsw-notes-wall__composer { display: flex; flex-direction: column; gap: 8px; padding: 10px 12px 9px; background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; }
.dsw-notes-wall__composer:focus-within { border-color: var(--dsw-alias-brand-primary); }
.dsw-notes-wall__textarea { width: 100%; min-height: 58px; max-height: 240px; padding: 0; font: inherit; font-size: 15px; line-height: 1.6; color: inherit; background: transparent; border: 0; outline: none; resize: vertical; }
.dsw-notes-wall__textarea::placeholder { color: var(--dsw-alias-label-secondary); }
.dsw-notes-wall__composer-bar { display: flex; align-items: center; gap: 10px; }
.dsw-notes-wall__swatches { display: flex; align-items: center; gap: 6px; }
.dsw-notes-wall__swatch { width: 19px; height: 19px; padding: 0; border: 1px solid rgba(0, 0, 0, 0.14); border-radius: 50%; cursor: pointer; }
.dsw-notes-wall__swatch[data-color="yellow"] { background: #f2c94c; }
.dsw-notes-wall__swatch[data-color="mint"] { background: #58c9a0; }
.dsw-notes-wall__swatch[data-color="sky"] { background: #63a9f0; }
.dsw-notes-wall__swatch[data-color="rose"] { background: #ef8fa6; }
.dsw-notes-wall__swatch[data-color="lilac"] { background: #a99bf0; }
.dsw-notes-wall__swatch[data-color="sand"] { background: #d3ab84; }
.dsw-notes-wall__swatch.is-active { box-shadow: 0 0 0 2px var(--dsw-alias-bg-layer-1), 0 0 0 3.5px var(--dsw-alias-brand-primary); }
.dsw-notes-wall__swatch--random { display: inline-flex; align-items: center; justify-content: center; color: var(--dsw-alias-label-secondary); background: var(--dsw-alias-bg-layer-2); border-style: dashed; border-color: var(--dsw-alias-border-l2); }
.dsw-notes-wall__swatch--random.is-active { color: var(--dsw-alias-brand-primary); border-color: var(--dsw-alias-brand-primary); }
.dsw-notes-wall__hint { margin-left: auto; font-size: 12.5px; color: var(--dsw-alias-label-secondary); }
.dsw-notes-wall__btn { height: 32px; padding: 0 14px; font: inherit; font-size: 13.5px; color: inherit; background: transparent; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; cursor: pointer; }
.dsw-notes-wall__btn:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); }
.dsw-notes-wall__btn:disabled { opacity: 0.5; cursor: default; }
.dsw-notes-wall__btn--primary { color: #ffffff; background: var(--dsw-alias-brand-primary); border-color: transparent; font-weight: 500; }
.dsw-notes-wall__btn--primary:hover:not(:disabled) { background: var(--dsw-alias-brand-primary); opacity: 0.9; }
.dsw-notes-wall__btn--small { height: 26px; padding: 0 10px; font-size: 12.5px; border-radius: 6px; }
.dsw-notes-wall__error { flex: 0 0 auto; margin: 0 24px 4px; padding: 7px 10px; font-size: 13px; color: var(--dsw-alias-state-error-primary); border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; }
.dsw-notes-wall__body { flex: 1 1 auto; min-height: 0; padding: 2px 24px 28px; overflow-y: auto; }
.dsw-notes-wall__grid { display: flex; flex-wrap: wrap; align-items: flex-start; align-content: flex-start; gap: 12px; }
.dsw-notes-wall__note { position: relative; display: flex; flex-direction: column; gap: 7px; width: 232px; max-width: 100%; min-height: 74px; padding: 11px 13px 10px; background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; }
.dsw-notes-wall__note[data-color="yellow"] { background: color-mix(in srgb, #f2c94c 24%, var(--dsw-alias-bg-layer-1)); border-color: color-mix(in srgb, #c9a227 32%, var(--dsw-alias-border-l1)); }
.dsw-notes-wall__note[data-color="mint"] { background: color-mix(in srgb, #58c9a0 22%, var(--dsw-alias-bg-layer-1)); border-color: color-mix(in srgb, #2f9c76 30%, var(--dsw-alias-border-l1)); }
.dsw-notes-wall__note[data-color="sky"] { background: color-mix(in srgb, #63a9f0 22%, var(--dsw-alias-bg-layer-1)); border-color: color-mix(in srgb, #3d7fc4 30%, var(--dsw-alias-border-l1)); }
.dsw-notes-wall__note[data-color="rose"] { background: color-mix(in srgb, #ef8fa6 22%, var(--dsw-alias-bg-layer-1)); border-color: color-mix(in srgb, #c2627a 30%, var(--dsw-alias-border-l1)); }
.dsw-notes-wall__note[data-color="lilac"] { background: color-mix(in srgb, #a99bf0 22%, var(--dsw-alias-bg-layer-1)); border-color: color-mix(in srgb, #7d6ec4 30%, var(--dsw-alias-border-l1)); }
.dsw-notes-wall__note[data-color="sand"] { background: color-mix(in srgb, #d3ab84 24%, var(--dsw-alias-bg-layer-1)); border-color: color-mix(in srgb, #a8805a 30%, var(--dsw-alias-border-l1)); }
.dsw-notes-wall__note[data-pinned="true"] { border-color: var(--dsw-alias-brand-primary); }
.dsw-notes-wall__note[data-sized="true"] .dsw-notes-wall__note-text { min-height: 0; overflow-y: auto; }
.dsw-notes-wall__resize { position: absolute; right: 3px; bottom: 3px; width: 17px; height: 17px; cursor: nwse-resize; opacity: 0; transition: opacity 0.12s ease; touch-action: none; user-select: none; }
.dsw-notes-wall__resize::after { content: ""; position: absolute; right: 1px; bottom: 1px; width: 8px; height: 8px; border-right: 2px solid var(--dsw-alias-label-secondary); border-bottom: 2px solid var(--dsw-alias-label-secondary); border-bottom-right-radius: 2px; }
.dsw-notes-wall__note:hover .dsw-notes-wall__resize, .dsw-notes-wall__note:focus-within .dsw-notes-wall__resize { opacity: 1; }
.dsw-notes-wall__resize:hover::after { border-color: var(--dsw-alias-brand-primary); }
.dsw-notes-wall__stamp { display: inline-flex; align-items: center; gap: 5px; min-width: 0; }
.dsw-notes-wall__pinned-mark { display: inline-flex; align-items: center; color: var(--dsw-alias-brand-primary); }
.dsw-notes-wall__pinned-mark svg { width: 13px; height: 13px; }
.dsw-notes-wall__note-actions { display: flex; align-items: center; gap: 4px; opacity: 0; transition: opacity 0.12s ease; }
.dsw-notes-wall__note-actions--static { opacity: 1; }
.dsw-notes-wall__note:hover .dsw-notes-wall__note-actions, .dsw-notes-wall__note:focus-within .dsw-notes-wall__note-actions { opacity: 1; }
.dsw-notes-wall__icon-btn { display: inline-flex; align-items: center; justify-content: center; width: 30px; height: 30px; padding: 0; color: var(--dsw-alias-label-secondary); background: transparent; border: 0; border-radius: 8px; cursor: pointer; }
.dsw-notes-wall__icon-btn:hover { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-2); }
.dsw-notes-wall__icon-btn--danger:hover { color: var(--dsw-alias-state-error-primary); }
.dsw-notes-wall__icon-btn.is-confirming { width: auto; padding: 0 9px; color: var(--dsw-alias-state-error-primary); }
.dsw-notes-wall__confirm { font-size: 12.5px; white-space: nowrap; }
.dsw-notes-wall__aa { font-size: 13px; font-weight: 600; letter-spacing: -0.02em; }
.dsw-notes-wall__icon-btn--aa.is-active { color: var(--dsw-alias-brand-primary); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent); }
.dsw-notes-wall__format { display: flex; flex-direction: column; gap: 6px; padding: 7px 8px; background: var(--dsw-alias-bg-layer-2); border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; }
.dsw-notes-wall__format-row { display: flex; align-items: center; gap: 4px; }
.dsw-notes-wall__format-size { min-width: 26px; text-align: center; font-size: 12px; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.dsw-notes-wall__format-btn { display: inline-flex; align-items: center; justify-content: center; height: 26px; min-width: 28px; padding: 0 6px; color: var(--dsw-alias-label-secondary); background: transparent; border: 1px solid var(--dsw-alias-border-l1); border-radius: 7px; cursor: pointer; line-height: 1; }
.dsw-notes-wall__format-btn:hover { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-1); }
.dsw-notes-wall__format-btn.is-active { color: var(--dsw-alias-brand-primary); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent); border-color: var(--dsw-alias-brand-primary); }
.dsw-notes-wall__format-btn--flag { min-width: 30px; }
.dsw-notes-wall__note-text { flex: 0 1 auto; min-height: 0; font-size: 15px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; cursor: text; border-radius: 4px; }
.dsw-notes-wall__note-text:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.dsw-notes-wall__note-editor { width: 100%; min-height: 78px; padding: 6px 8px; font: inherit; font-size: 15px; line-height: 1.6; color: inherit; background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-brand-primary); border-radius: 8px; outline: none; resize: vertical; }
.dsw-notes-wall__note-footer { flex: 0 0 auto; margin-top: auto; padding-right: 10px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 8px; }
.dsw-notes-wall__time { font-size: 12px; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.dsw-notes-wall__empty { display: flex; flex-direction: column; align-items: center; gap: 8px; max-width: 320px; margin: 48px auto 0; text-align: center; color: var(--dsw-alias-label-secondary); }
.dsw-notes-wall__empty-art { color: var(--dsw-alias-label-secondary); opacity: 0.6; }
.dsw-notes-wall__empty-title { margin: 0; font-size: 16px; font-weight: 600; color: var(--dsw-alias-label-primary); }
.dsw-notes-wall__empty-text { margin: 0; font-size: 13.5px; }
.dsw-notes-wall__note-text:focus-visible, .dsw-notes-wall__btn:focus-visible, .dsw-notes-wall__icon-btn:focus-visible, .dsw-notes-wall__format-btn:focus-visible, .dsw-notes-wall__swatch:focus-visible, .dsw-notes-wall__search:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
`;

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        bridge.translate = ctx.locale.bind(NS);
        bridge.subscribe = (listener) => ctx.locale.subscribe(listener);

        for (const locale of Object.keys(DICT)) {
          ctx.effect(() => ctx.locale.register(NS, locale, DICT[locale]), `notes-wall: locale ${locale}`);
        }

        ctx.slots.inject('sidebar.panellist', () =>
          ctx.slots.register(
            {
              name: 'sidebar.panellist',
              id: PANE_ID,
              order: 20,
              label: () => T('pane.title'),
            },
            NotesIcon,
          ),
        );

        ctx.slots.inject('main', () =>
          ctx.slots.register(
            {
              name: 'main',
              key: PANE_ID,
            },
            NotesPage,
          ),
        );
      },
    };
  },
});
