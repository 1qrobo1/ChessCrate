import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check, ChevronDown, ChevronRight, ChevronUp, Folder, GripVertical, Plus, Search, Settings, Trash2, X
} from 'lucide-react';
import {
  GRID_SIZES, MAX_PINS, NAV_PAGES, isValidShortcut,
  isReservedShortcut, pageById, shortcutFromEvent, shortcutLabel
} from '../state/navigation.js';
import { PageIcon } from '../components/topbar.jsx';
import { SettingsGroup, SettingsRow, SettingsToggle } from '../components/settings-controls.jsx';
import { EmptyState } from '../components/ui/Primitives.jsx';
import { UI_STYLES, UI_STYLE_EVENT, readUiStyle, styleById } from '../state/ui-styles.js';

const FEATURE_GROUPS = ['Review', 'Train', 'Play', 'Study Drills', 'Progress', 'Coach', 'Settings'];

function FeaturePickerModal({ open, title, existingIds = [], onSelect, onClose }) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);

  const existingSet = useMemo(() => new Set(existingIds), [existingIds]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? NAV_PAGES.filter((page) => (
        page.label.toLowerCase().includes(q)
        || page.group.toLowerCase().includes(q)
        || page.id.toLowerCase().includes(q)
        || page.path.toLowerCase().includes(q)
      ))
      : NAV_PAGES;
    const grouped = [];
    for (const group of FEATURE_GROUPS) {
      const items = list.filter((p) => p.group === group);
      if (items.length) grouped.push({ group, items });
    }
    return grouped;
  }, [query]);

  const flat = useMemo(
    () => filtered.flatMap((section) => section.items),
    [filtered]
  );

  useEffect(() => {
    if (!open) return undefined;
    setQuery('');
    setActive(0);
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const choose = (page) => {
    if (!page || existingSet.has(page.id)) return;
    onSelect(page.id);
    onClose();
  };

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((idx) => (flat.length ? (idx + 1) % flat.length : 0));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((idx) => (flat.length ? (idx - 1 + flat.length) % flat.length : 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      choose(flat[active]);
    }
  };

  let optionIndex = -1;

  return (
    <div
      className="occ-palette-backdrop"
      role="presentation"
      data-testid="feature-picker-backdrop"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <section
        className="occ-palette"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-testid="feature-picker-modal"
        onKeyDown={onKeyDown}
      >
        <div className="occ-palette-field">
          <Search size={18} aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="occ-feature-picker-results"
            aria-autocomplete="list"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={title}
            aria-label={title}
            data-testid="feature-picker-input"
          />
          <kbd className="occ-kbd">esc</kbd>
        </div>

        <div className="occ-palette-results" id="occ-feature-picker-results" role="listbox" aria-label="All features">
          {filtered.length === 0 ? (
            <p className="occ-palette-empty">
              No features match &ldquo;{query.trim()}&rdquo;.
            </p>
          ) : (
            filtered.map((section) => (
              <div key={section.group} className="occ-palette-group" role="group" aria-label={section.group}>
                <div className="occ-palette-group-header" aria-hidden="true">
                  {section.group}
                </div>
                {section.items.map((page) => {
                  optionIndex += 1;
                  const idx = optionIndex;
                  const isAdded = existingSet.has(page.id);
                  const isActive = idx === active;
                  return (
                    <div
                      key={page.id}
                      role="option"
                      aria-selected={isActive}
                      aria-disabled={isAdded}
                      data-active={isActive || undefined}
                      data-testid={`feature-picker-option-${page.id}`}
                      className={`occ-palette-row${isActive ? ' is-active' : ''}${isAdded ? ' is-added' : ''}`}
                      onPointerEnter={() => setActive(idx)}
                      onPointerDown={(event) => event.preventDefault()}
                      onClick={() => choose(page)}
                    >
                      <PageIcon name={page.icon} size={16} />
                      <div className="occ-palette-copy">
                        <span className="occ-palette-label">{page.label}</span>
                        <span className="occ-palette-subtitle">{page.path}</span>
                      </div>
                      {isAdded ? (
                        <span className="occ-picker-added-badge">
                          <Check size={13} aria-hidden="true" />
                          Added
                        </span>
                      ) : (
                        <span className="occ-picker-add-hint">Add</span>
                      )}
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <footer className="occ-palette-foot">
          <span><kbd className="occ-kbd">↑</kbd><kbd className="occ-kbd">↓</kbd> navigate</span>
          <span><kbd className="occ-kbd">↵</kbd> add feature</span>
          <span><kbd className="occ-kbd">esc</kbd> close</span>
        </footer>
      </section>
    </div>
  );
}

export function SettingsNavigationPage({
  layout, onNavigate, onOpenSettingsSection, onTogglePin, onAddFolder, onRenameFolder, onSetFolderPages, onDeleteFolder,
  onShortcut, onSlashToggle, onGridLock, onGridSize, onCustomiseBar, onMoveItem
}) {
  const [openFolderId, setOpenFolderId] = useState(null);
  const [folderDraft, setFolderDraft] = useState('');
  const [pickerTarget, setPickerTarget] = useState(null); // null | { kind: 'top' } | { kind: 'folder', folderId: string }
  const [capturing, setCapturing] = useState(false);
  const [captureError, setCaptureError] = useState('');
  const [dragKey, setDragKey] = useState(null);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderError, setNewFolderError] = useState('');
  const [pendingRemoveKey, setPendingRemoveKey] = useState(null);
  const [pendingDeleteFolderId, setPendingDeleteFolderId] = useState(null);
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const captureRef = useRef(null);
  const newFolderInputRef = useRef(null);

  const navItems = useMemo(() => (
    layout.items
      .map((item, layoutIndex) => {
        if (item.key.startsWith('pin:')) {
          const page = pageById(item.key.slice(4));
          return page ? { kind: 'page', key: item.key, layoutIndex, page } : null;
        }
        if (item.key.startsWith('folder:')) {
          const folder = layout.folders.find((f) => f.id === item.key.split(':')[1]);
          return folder ? { kind: 'folder', key: item.key, layoutIndex, folder } : null;
        }
        return null;
      })
      .filter(Boolean)
  ), [layout.items, layout.folders]);

  useEffect(() => {
    if (!capturing) return undefined;
    const onKeyDown = (event) => {
      event.preventDefault();
      // Capture on window and stop the event so the shell shortcut handler and
      // browser defaults cannot open the palette while a new key is recorded.
      event.stopImmediatePropagation();
      if (event.key === 'Escape') { setCapturing(false); setCaptureError(''); return; }
      if (['Shift', 'Control', 'Meta', 'Alt'].includes(event.key)) return;
      const shortcut = shortcutFromEvent(event);
      if (!shortcut) { setCaptureError('Use a letter or number with ⌘/Ctrl.'); return; }
      if (!shortcut.mod) { setCaptureError('Include ⌘ or Ctrl.'); return; }
      if (isReservedShortcut(shortcut)) { setCaptureError('Reserved by browser. Try another key.'); return; }
      if (!isValidShortcut(shortcut)) { setCaptureError('Shortcut unavailable.'); return; }
      onShortcut(shortcut);
      setCapturing(false);
      setCaptureError('');
      setFeedbackMessage(`Search shortcut set to ${shortcutLabel(shortcut, typeof navigator !== 'undefined' ? navigator.platform : '')}.`);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [capturing, onShortcut]);

  useEffect(() => {
    if (!newFolderOpen) return undefined;
    setNewFolderName('');
    setNewFolderError('');
    const timer = window.setTimeout(() => newFolderInputRef.current?.focus(), 30);
    return () => window.clearTimeout(timer);
  }, [newFolderOpen]);

  const closeNewFolder = () => {
    setNewFolderOpen(false);
    setNewFolderName('');
    setNewFolderError('');
  };

  const createFolder = () => {
    const name = newFolderName.trim();
    if (!name) {
      setNewFolderError('Enter a folder name.');
      return;
    }
    onAddFolder?.(name);
    setFeedbackMessage(`Folder “${name}” created.`);
    closeNewFolder();
  };

  const [activeStyle, setActiveStyle] = useState(readUiStyle);

  useEffect(() => {
    const sync = (event) => setActiveStyle(event?.detail?.id || readUiStyle());
    window.addEventListener(UI_STYLE_EVENT, sync);
    return () => window.removeEventListener(UI_STYLE_EVENT, sync);
  }, []);

  const toggleOpenFolder = (folder) => {
    if (openFolderId === folder.id) {
      if (folderDraft.trim() && folderDraft.trim() !== folder.name) {
        onRenameFolder(folder.id, folderDraft);
      }
      setOpenFolderId(null);
      return;
    }
    setOpenFolderId(folder.id);
    setFolderDraft(folder.name);
  };

  const moveNavItem = (fromIdx, toIdx) => {
    if (!onMoveItem || fromIdx === toIdx || toIdx < 0 || toIdx >= navItems.length) return;
    const source = navItems[fromIdx];
    const target = navItems[toIdx];
    if (!source || !target) return;
    onMoveItem(source.key, target.layoutIndex);
  };

  const moveFolderPage = (folder, fromIdx, toIdx) => {
    if (toIdx < 0 || toIdx >= folder.pages.length || fromIdx === toIdx) return;
    const next = [...folder.pages];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    onSetFolderPages(folder.id, next);
  };

  const removeFolderPage = (folder, pageId) => {
    onSetFolderPages(folder.id, folder.pages.filter((id) => id !== pageId));
  };

  const pickerFolder = pickerTarget?.kind === 'folder'
    ? layout.folders.find((f) => f.id === pickerTarget.folderId) || null
    : null;

  const handlePickerSelect = (pageId) => {
    if (!pickerTarget) return;
    if (pickerTarget.kind === 'top') {
      if (!layout.pinned.includes(pageId)) onTogglePin(pageId);
    } else if (pickerTarget.kind === 'folder' && pickerFolder) {
      if (!pickerFolder.pages.includes(pageId)) {
        onSetFolderPages(pickerFolder.id, [...pickerFolder.pages, pageId]);
      }
    }
  };

  const content = (
    <div className="settings-main">
      <header className="settings-head">
        <h1>Navigation</h1>
        <p>Reorder tabs, folders, and search hotkeys.</p>
      </header>

      <div className="settings-stack">
        {feedbackMessage && (
          <p className="occ-set-notice" role="status" aria-live="polite" data-testid="nav-settings-feedback">
            {feedbackMessage}
          </p>
        )}

        {newFolderOpen && (
          <div className="occ-set-confirm" role="dialog" aria-label="New folder" data-testid="nav-new-folder-dialog">
            <label htmlFor="nav-new-folder-input" className="occ-set-hint">Folder name</label>
            <input
              ref={newFolderInputRef}
              id="nav-new-folder-input"
              type="text"
              className="occ-set-input"
              data-testid="nav-new-folder-input"
              value={newFolderName}
              maxLength={40}
              placeholder="e.g. Study Drills"
              onChange={(event) => { setNewFolderName(event.target.value); setNewFolderError(''); }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') { event.preventDefault(); createFolder(); }
                if (event.key === 'Escape') { event.preventDefault(); closeNewFolder(); }
              }}
            />
            {newFolderError && <p className="occ-set-hint" role="alert" style={{ color: 'var(--destructive)' }}>{newFolderError}</p>}
            <div className="button-row">
              <button type="button" className="primary compact" data-testid="nav-new-folder-confirm" onClick={createFolder}>
                Create folder
              </button>
              <button type="button" className="ghost compact" data-testid="nav-new-folder-cancel" onClick={closeNewFolder}>
                Cancel
              </button>
            </div>
          </div>
        )}

        <SettingsGroup title="Top bar">
          <SettingsRow
            title="Customise bar"
            hint="Adjust item spacing and icon labels"
            control={
              <div className="button-row">
                <button
                  type="button"
                  className="primary compact"
                  data-testid="nav-edit-bar-btn"
                  onClick={() => {
                    onCustomiseBar?.();
                    setFeedbackMessage('Top bar edit mode is on. Use the Done button in the bar editor to finish.');
                  }}
                >
                  <Settings size={14} aria-hidden="true" />Edit bar
                </button>
                <button
                  type="button"
                  className="secondary compact"
                  data-testid="nav-open-appearance-btn"
                  title="Open Appearance settings"
                  onClick={() => (onOpenSettingsSection ? onOpenSettingsSection('appearance') : onNavigate('settings', 'appearance'))}
                >
                  Appearance: {styleById(activeStyle).name} ({UI_STYLES.length} themes)
                </button>
              </div>
            }
          />
        </SettingsGroup>

        <SettingsGroup
          title="Navigation items"
          action={
            <div className="button-row">
              <button
                type="button"
                className="secondary compact"
                data-testid="nav-add-tab-btn"
                disabled={layout.pinned.length >= MAX_PINS}
                onClick={() => setPickerTarget({ kind: 'top' })}
              >
                <Plus size={14} aria-hidden="true" />Add tab
              </button>
              <button
                type="button"
                className="secondary compact"
                data-testid="nav-add-folder-btn"
                onClick={() => setNewFolderOpen(true)}
              >
                <Folder size={14} aria-hidden="true" />New folder
              </button>
            </div>
          }
        >
          {navItems.length === 0 ? (
            <EmptyState
              icon={Folder}
              title="No navigation items"
              description="Add tabs or folders to build your sidebar and dock."
            />
          ) : (
            navItems.map((entry, index) => {
              if (entry.kind === 'page') {
                const { page, key } = entry;
                return (
                  <div
                    className="occ-pin-row"
                    key={key}
                    data-testid={`nav-item-${key}`}
                    draggable
                    onDragStart={() => setDragKey(key)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => {
                      const fromIdx = navItems.findIndex((i) => i.key === dragKey);
                      if (fromIdx !== -1 && fromIdx !== index) moveNavItem(fromIdx, index);
                      setDragKey(null);
                    }}
                  >
                    <span className="settings-grip" aria-hidden="true"><GripVertical size={15} /></span>
                    <PageIcon name={page.icon} />
                    <span className="occ-pin-label">{page.label}</span>
                    <div className="occ-pin-actions">
                      {pendingRemoveKey === key ? (
                        <>
                          <span className="occ-set-hint">Remove?</span>
                          <button
                            type="button"
                            className="secondary compact"
                            data-testid={`nav-remove-confirm-${page.id}`}
                            onClick={() => {
                              onTogglePin(page.id);
                              setPendingRemoveKey(null);
                              setFeedbackMessage(`${page.label} removed from navigation. Add it back with Add tab.`);
                            }}
                          >
                            Remove
                          </button>
                          <button
                            type="button"
                            className="ghost compact"
                            data-testid={`nav-remove-cancel-${page.id}`}
                            onClick={() => setPendingRemoveKey(null)}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="occ-icon-btn"
                            aria-label={`Move ${page.label} up`}
                            disabled={index === 0}
                            onClick={() => moveNavItem(index, index - 1)}
                          >
                            <ChevronUp size={15} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="occ-icon-btn"
                            aria-label={`Move ${page.label} down`}
                            disabled={index === navItems.length - 1}
                            onClick={() => moveNavItem(index, index + 1)}
                          >
                            <ChevronDown size={15} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="occ-icon-btn"
                            aria-label={`Remove ${page.label}`}
                            onClick={() => setPendingRemoveKey(key)}
                          >
                            <X size={15} aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              }

              const { folder, key } = entry;
              const isOpen = openFolderId === folder.id;
              const summary = folder.pages.length
                ? `${folder.pages.length} ${folder.pages.length === 1 ? 'feature' : 'features'}`
                : 'Empty folder';

              return (
                <div
                  key={key}
                  className={`occ-nav-folder-block${isOpen ? ' is-open' : ''}`}
                  data-testid={`nav-item-${key}`}
                  draggable
                  onDragStart={() => setDragKey(key)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={() => {
                    const fromIdx = navItems.findIndex((i) => i.key === dragKey);
                    if (fromIdx !== -1 && fromIdx !== index) moveNavItem(fromIdx, index);
                    setDragKey(null);
                  }}
                >
                  <div className="occ-pin-row occ-nav-folder-row">
                    <span className="settings-grip" aria-hidden="true"><GripVertical size={15} /></span>
                    <button
                      type="button"
                      className="occ-nav-folder-toggle"
                      data-testid={`folder-toggle-${folder.id}`}
                      aria-expanded={isOpen}
                      onClick={() => toggleOpenFolder(folder)}
                    >
                      {isOpen
                        ? <ChevronDown size={15} aria-hidden="true" />
                        : <ChevronRight size={15} aria-hidden="true" />}
                      <Folder size={16} aria-hidden="true" />
                      <span className="occ-nav-folder-copy">
                        <span className="occ-pin-label">{folder.name}</span>
                        <span className="occ-set-hint">{summary}</span>
                      </span>
                    </button>
                    <div className="occ-pin-actions">
                      <button
                        type="button"
                        className="occ-icon-btn occ-folder-add-btn"
                        data-testid={`folder-quick-add-${folder.id}`}
                        aria-label={`Add feature to ${folder.name}`}
                        title={`Add feature to ${folder.name}`}
                        onClick={() => setPickerTarget({ kind: 'folder', folderId: folder.id })}
                      >
                        <Plus size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="occ-icon-btn"
                        data-testid={`folder-move-up-${folder.id}`}
                        aria-label={`Move ${folder.name} up`}
                        disabled={index === 0}
                        onClick={() => moveNavItem(index, index - 1)}
                      >
                        <ChevronUp size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="occ-icon-btn"
                        data-testid={`folder-move-down-${folder.id}`}
                        aria-label={`Move ${folder.name} down`}
                        disabled={index === navItems.length - 1}
                        onClick={() => moveNavItem(index, index + 1)}
                      >
                        <ChevronDown size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="occ-icon-btn"
                        aria-label={`Delete ${folder.name}`}
                        data-testid={`folder-delete-${folder.id}`}
                        onClick={() => {
                          setPendingDeleteFolderId((current) => current === folder.id ? null : folder.id);
                          setOpenFolderId(folder.id);
                        }}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {pendingDeleteFolderId === folder.id && (
                    <div className="occ-set-confirm" role="alertdialog" aria-label={`Delete ${folder.name} folder`} data-testid={`folder-delete-confirm-box-${folder.id}`}>
                      <p>Delete the “{folder.name}” folder? Its pages stay available in the Add tab picker.</p>
                      <div className="button-row">
                        <button
                          type="button"
                          className="ghost compact"
                          onClick={() => setPendingDeleteFolderId(null)}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          className="secondary compact settings-data-clear"
                          data-testid={`folder-delete-confirm-${folder.id}`}
                          onClick={() => {
                            onDeleteFolder(folder.id);
                            if (openFolderId === folder.id) setOpenFolderId(null);
                            setPendingDeleteFolderId(null);
                            setFeedbackMessage(`Folder “${folder.name}” deleted.`);
                          }}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                          Delete folder
                        </button>
                      </div>
                    </div>
                  )}

                  {isOpen && (
                    <div className="occ-folder-editor occ-nav-folder-contents" data-testid={`folder-editor-${folder.id}`}>
                      <div className="occ-folder-name-row">
                        <label htmlFor={`folder-name-${folder.id}`} className="occ-set-hint">Folder name</label>
                        <input
                          id={`folder-name-${folder.id}`}
                          className="occ-set-input"
                          aria-label="Folder name"
                          value={folderDraft}
                          onChange={(event) => setFolderDraft(event.target.value)}
                          onBlur={() => onRenameFolder(folder.id, folderDraft)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              onRenameFolder(folder.id, folderDraft);
                              event.currentTarget.blur();
                            }
                          }}
                        />
                      </div>

                      <div className="occ-folder-items-list" role="list" aria-label={`Features in ${folder.name}`}>
                        {folder.pages.length === 0 ? (
                          <span className="occ-set-hint occ-folder-empty-hint">
                            No features in this folder yet. Click + below to add one.
                          </span>
                        ) : (
                          folder.pages.map((pageId, pageIdx) => {
                            const page = pageById(pageId);
                            if (!page) return null;
                            return (
                              <div key={page.id} className="occ-folder-item-row" role="listitem">
                                <PageIcon name={page.icon} size={15} />
                                <span className="occ-pin-label">{page.label}</span>
                                <div className="occ-pin-actions">
                                  <button
                                    type="button"
                                    className="occ-icon-btn"
                                    aria-label={`Move ${page.label} up in ${folder.name}`}
                                    disabled={pageIdx === 0}
                                    onClick={() => moveFolderPage(folder, pageIdx, pageIdx - 1)}
                                  >
                                    <ChevronUp size={14} aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    className="occ-icon-btn"
                                    aria-label={`Move ${page.label} down in ${folder.name}`}
                                    disabled={pageIdx === folder.pages.length - 1}
                                    onClick={() => moveFolderPage(folder, pageIdx, pageIdx + 1)}
                                  >
                                    <ChevronDown size={14} aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    className="occ-icon-btn"
                                    aria-label={`Remove ${page.label} from ${folder.name}`}
                                    onClick={() => removeFolderPage(folder, page.id)}
                                  >
                                    <X size={14} aria-hidden="true" />
                                  </button>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>

                      <div className="occ-folder-editor-foot">
                        <button
                          type="button"
                          className="secondary compact occ-folder-add-trigger"
                          data-testid={`folder-add-feature-${folder.id}`}
                          onClick={() => setPickerTarget({ kind: 'folder', folderId: folder.id })}
                        >
                          <Plus size={14} aria-hidden="true" />Add feature
                        </button>
                        <button
                          type="button"
                          className="ghost compact"
                          data-testid={`folder-editor-delete-${folder.id}`}
                          onClick={() => setPendingDeleteFolderId(folder.id)}
                        >
                          Delete folder
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </SettingsGroup>

        <SettingsGroup title="Search & grid">
          <SettingsRow
            title="Search shortcut"
            hint={captureError || (capturing ? 'Press a key combination…' : 'Open quick jump from anywhere')}
            control={
              <div className="button-row">
                <kbd className="occ-kbd">{shortcutLabel(layout.search.shortcut, navigator.platform)}</kbd>
                <button
                  ref={captureRef}
                  type="button"
                  className={capturing ? 'primary compact' : 'secondary compact'}
                  data-testid="nav-shortcut-change-btn"
                  onClick={() => { setCapturing((open) => !open); setCaptureError(''); }}
                  aria-pressed={capturing}
                >
                  {capturing ? 'Listening…' : 'Change'}
                </button>
                {capturing && (
                  <button
                    type="button"
                    className="ghost compact"
                    data-testid="nav-shortcut-cancel-btn"
                    onClick={() => { setCapturing(false); setCaptureError(''); }}
                  >
                    Cancel
                  </button>
                )}
              </div>
            }
          />
          {(capturing || captureError) && (
            <p
              className="occ-set-notice"
              role="status"
              aria-live="polite"
              data-testid="nav-shortcut-capture-status"
            >
              {captureError || 'Listening for a shortcut… Press a key combination such as Ctrl+J, or Escape to cancel.'}
            </p>
          )}
          <SettingsToggle
            title="Open search with /"
            hint="Ignored while typing in inputs"
            checked={layout.search.slash}
            onChange={onSlashToggle}
          />
          <SettingsToggle
            title="Snap to grid"
            hint="Align bar items while dragging"
            checked={layout.grid.lock}
            onChange={onGridLock}
          />
          <SettingsRow
            title="Grid step"
            hint="Pixel increment for bar alignment"
            control={
              <div className="occ-seg" role="group" data-segmented="true" aria-label="Grid size">
                {GRID_SIZES.map((size) => (
                  <button
                    key={size}
                    type="button"
                    className={layout.grid.size === size ? 'is-active' : ''}
                    aria-pressed={layout.grid.size === size}
                    onClick={() => onGridSize(size)}
                  >
                    {size}px
                  </button>
                ))}
              </div>
            }
          />
        </SettingsGroup>
      </div>

      <FeaturePickerModal
        open={Boolean(pickerTarget)}
        title={pickerFolder ? `Add feature to "${pickerFolder.name}"…` : 'Add feature tab to navigation…'}
        existingIds={pickerFolder ? pickerFolder.pages : layout.pinned}
        onSelect={handlePickerSelect}
        onClose={() => setPickerTarget(null)}
      />
    </div>
  );

  return content;
}
