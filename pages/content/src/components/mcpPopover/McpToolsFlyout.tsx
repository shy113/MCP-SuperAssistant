import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { useAvailableTools, useToolEnablement } from '../../hooks';
import { META_TOOLS } from '@src/core/metaTools';

interface Rect {
  top: number;
  left: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

interface McpToolsFlyoutProps {
  isDarkMode: boolean;
  anchorRect: Rect;
  getAnchorRect: () => Rect;
  onClose: () => void;
  onPointerEnter: () => void;
  onPointerLeave: () => void;
}

interface ExtendedTool {
  name: string;
  description?: string;
  displayName: string;
  originalName: string;
}

interface Position {
  left: number;
  top?: number;
  bottom?: number;
  up: boolean;
  maxHeight: number;
}

const PANEL_WIDTH = 330;
const MARGIN = 8;
const GAP = 8;

const computePosition = (rect: Rect): Position => {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const maxHeight = Math.min(460, vh - 2 * MARGIN);
  let left = rect.right + GAP;
  if (left + PANEL_WIDTH > vw - MARGIN) {
    left = rect.left - GAP - PANEL_WIDTH;
    if (left < MARGIN) {
      left = Math.max(MARGIN, Math.min(vw - PANEL_WIDTH - MARGIN, rect.right + GAP));
    }
  }
  return rect.top > vh / 2
    ? { left, bottom: Math.max(MARGIN, vh - rect.bottom), up: true, maxHeight }
    : { left, top: Math.max(MARGIN, rect.top), up: false, maxHeight };
};

const detectPageDark = (fallbackDark: boolean): boolean =>
  fallbackDark ||
  !!document.body?.classList.contains('dark-theme') ||
  !!document.documentElement?.classList.contains('dark-theme');

const McpToolsPanelContent = ({ isDark }: { isDark: boolean }) => {
  const { tools } = useAvailableTools();
  const {
    enabledTools,
    enableTool,
    disableTool,
    enableAllTools,
    disableAllTools,
    isToolEnabled,
    loadToolEnablementState,
    isLoadingEnablement,
  } = useToolEnablement();

  const [searchQuery, setSearchQuery] = useState('');
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (tools.length > 0) {
      void loadToolEnablementState();
    }
  }, [tools.length, loadToolEnablementState]);

  const groupedTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const map: Record<string, ExtendedTool[]> = {};
    (tools || []).forEach(tool => {
      let groupName: string;
      let displayName: string;
      const dotIdx = tool.name.indexOf('.');
      if (META_TOOLS.has(tool.name)) {
        groupName = 'Discovery';
        displayName = tool.name;
      } else if (tool.name.startsWith('browser_')) {
        groupName = 'Browser';
        displayName = tool.name;
      } else if (dotIdx > 0) {
        groupName = tool.name.substring(0, dotIdx);
        displayName = tool.name.substring(dotIdx + 1);
      } else {
        groupName = 'Server';
        displayName = tool.name;
      }
      if (
        q &&
        !tool.name.toLowerCase().includes(q) &&
        !(tool.description && tool.description.toLowerCase().includes(q)) &&
        !groupName.toLowerCase().includes(q)
      ) {
        return;
      }
      if (!map[groupName]) map[groupName] = [];
      map[groupName].push({ ...tool, displayName, originalName: tool.name });
    });
    Object.keys(map).forEach(k =>
      map[k].sort((a, b) => (a.displayName || a.name).localeCompare(b.displayName || b.name)),
    );
    return map;
  }, [tools, searchQuery]);

  const sortedEntries = useMemo(
    () => Object.entries(groupedTools).sort(([a], [b]) => a.localeCompare(b)),
    [groupedTools],
  );
  const totalCount = useMemo(
    () => sortedEntries.reduce((sum, [, arr]) => sum + arr.length, 0),
    [sortedEntries],
  );
  const enabledCount = useMemo(
    () =>
      sortedEntries.reduce(
        (sum, [, arr]) => sum + arr.filter(t => enabledTools.has(t.originalName || t.name)).length,
        0,
      ),
    [sortedEntries, enabledTools],
  );

  const toggleExpand = (group: string) => {
    setExpandedGroups(prev => {
      const next = new Set(prev);
      if (next.has(group)) next.delete(group);
      else next.add(group);
      return next;
    });
  };

  const toggleGroup = (groupTools: ExtendedTool[]) => {
    const allEnabled = groupTools.every(t => isToolEnabled(t.originalName || t.name));
    groupTools.forEach(t => {
      const name = t.originalName || t.name;
      if (allEnabled) disableTool(name);
      else enableTool(name);
    });
  };

  const toggleTool = (name: string) => {
    if (isToolEnabled(name)) disableTool(name);
    else enableTool(name);
  };

  const palette = {
    bg: isDark ? '#2d2d2d' : '#ffffff',
    inputBg: isDark ? '#1e1e1e' : '#f8f9fa',
    groupBg: isDark ? '#35363a' : '#f8f9fa',
    toolBg: isDark ? '#242528' : '#ffffff',
    border: isDark ? '#444' : '#dadce0',
    divider: isDark ? '#3c3d40' : '#eceff1',
    text: isDark ? '#e8eaed' : '#202124',
    muted: isDark ? '#9aa0a6' : '#5f6368',
    dimmed: isDark ? '#70757a' : '#9aa0a6',
    accent: isDark ? '#8ab4f8' : '#1a73e8',
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        minHeight: 0,
        overflow: 'hidden',
        background: palette.bg,
        color: palette.text,
      }}>
      <div
        style={{
          padding: '10px 10px 8px 10px',
          borderBottom: `1px solid ${palette.border}`,
          flexShrink: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ position: 'absolute', left: 8, color: palette.muted, pointerEvents: 'none' }}>
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="text"
            placeholder="Search tools or servers..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              height: 30,
              padding: searchQuery ? '0 24px 0 27px' : '0 8px 0 27px',
              fontSize: 12,
              borderRadius: 6,
              border: `1px solid ${palette.border}`,
              background: palette.inputBg,
              color: palette.text,
              outline: 'none',
              boxSizing: 'border-box',
            }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              style={{
                position: 'absolute',
                right: 5,
                width: 18,
                height: 18,
                border: 'none',
                background: 'transparent',
                color: palette.muted,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 14,
                padding: 0,
                lineHeight: 1,
              }}>
              ×
            </button>
          )}
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 11,
            color: palette.muted,
            fontVariantNumeric: 'tabular-nums',
          }}>
          <span>
            {enabledCount} of {totalCount} enabled
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              onClick={() => enableAllTools()}
              disabled={isLoadingEnablement || totalCount === 0}
              style={{
                border: 'none',
                background: 'transparent',
                padding: 0,
                fontSize: 11,
                fontWeight: 600,
                color: palette.accent,
                cursor: isLoadingEnablement || totalCount === 0 ? 'not-allowed' : 'pointer',
                opacity: isLoadingEnablement || totalCount === 0 ? 0.5 : 1,
              }}>
              Enable all
            </button>
            <button
              type="button"
              onClick={() => disableAllTools()}
              disabled={isLoadingEnablement || totalCount === 0}
              style={{
                border: 'none',
                background: 'transparent',
                padding: 0,
                fontSize: 11,
                fontWeight: 600,
                color: palette.accent,
                cursor: isLoadingEnablement || totalCount === 0 ? 'not-allowed' : 'pointer',
                opacity: isLoadingEnablement || totalCount === 0 ? 0.5 : 1,
              }}>
              Disable all
            </button>
          </div>
        </div>
      </div>
      <div
        className="mcp-tools-list"
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          padding: '8px 10px',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}>
        {isLoadingEnablement && tools.length === 0 ? (
          <div style={{ padding: '24px 12px', textAlign: 'center', fontSize: 12, color: palette.muted }}>
            Loading tools...
          </div>
        ) : totalCount === 0 ? (
          <div style={{ padding: '24px 12px', textAlign: 'center', fontSize: 12, color: palette.muted }}>
            {searchQuery ? 'No tools match your search' : 'No tools available'}
          </div>
        ) : (
          sortedEntries.map(([groupName, groupTools]) => {
            const enabledInGroup = groupTools.filter(t => isToolEnabled(t.originalName || t.name)).length;
            const allOn = enabledInGroup === groupTools.length && groupTools.length > 0;
            const someOn = enabledInGroup > 0 && enabledInGroup < groupTools.length;
            const isExpanded = searchQuery.trim() !== '' || expandedGroups.has(groupName);
            return (
              <div
                key={groupName}
                style={{
                  border: `1px solid ${palette.border}`,
                  borderRadius: 8,
                  overflow: 'hidden',
                  flexShrink: 0,
                }}>
                <div
                  className="mcp-tools-group-row"
                  onClick={() => toggleExpand(groupName)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 7,
                    padding: '7px 9px',
                    background: palette.groupBg,
                    cursor: 'pointer',
                    userSelect: 'none',
                  }}>
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{
                      flexShrink: 0,
                      color: palette.muted,
                      transition: 'transform 140ms ease',
                      transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)',
                    }}>
                    <path d="m9 18 6-6-6-6" />
                  </svg>
                  <input
                    type="checkbox"
                    checked={allOn}
                    ref={el => {
                      if (el) el.indeterminate = someOn;
                    }}
                    onChange={() => toggleGroup(groupTools)}
                    onClick={e => e.stopPropagation()}
                    style={{ width: 14, height: 14, margin: 0, flexShrink: 0, cursor: 'pointer' }}
                  />
                  <span
                    title={groupName}
                    style={{
                      fontSize: 12.5,
                      fontWeight: 600,
                      color: palette.text,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      minWidth: 0,
                    }}>
                    {groupName}
                  </span>
                  <span
                    style={{
                      fontSize: 11,
                      color: palette.muted,
                      fontVariantNumeric: 'tabular-nums',
                      flexShrink: 0,
                      marginLeft: 'auto',
                    }}>
                    {enabledInGroup}/{groupTools.length}
                  </span>
                </div>
                {isExpanded && (
                  <div style={{ background: palette.toolBg, borderTop: `1px solid ${palette.border}` }}>
                    {groupTools.map((tool, idx) => {
                      const origName = tool.originalName || tool.name;
                      const enabled = isToolEnabled(origName);
                      return (
                        <div
                          key={origName}
                          className="mcp-tools-item-row"
                          onClick={() => toggleTool(origName)}
                          title={tool.description ? `${origName}\n${tool.description}` : origName}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 7,
                            padding: '6px 9px 6px 26px',
                            cursor: 'pointer',
                            userSelect: 'none',
                            borderBottom: idx === groupTools.length - 1 ? 'none' : `1px solid ${palette.divider}`,
                          }}>
                          <input
                            type="checkbox"
                            checked={enabled}
                            onChange={() => toggleTool(origName)}
                            onClick={e => e.stopPropagation()}
                            style={{ width: 13, height: 13, margin: 0, flexShrink: 0, cursor: 'pointer' }}
                          />
                          <span
                            style={{
                              fontSize: 12,
                              color: enabled ? palette.text : palette.dimmed,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              flex: 1,
                              minWidth: 0,
                            }}>
                            {tool.displayName || tool.name}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export const McpToolsFlyout = ({
  isDarkMode,
  anchorRect,
  getAnchorRect,
  onClose,
  onPointerEnter,
  onPointerLeave,
}: McpToolsFlyoutProps) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<Position>(() => computePosition(anchorRect));
  const isDark = detectPageDark(isDarkMode);

  useLayoutEffect(() => {
    setPos(computePosition(getAnchorRect()));
  }, [getAnchorRect]);

  useEffect(() => {
    const update = (e?: Event) => {
      if (e && e.type === 'scroll' && e.target instanceof Node && panelRef.current?.contains(e.target)) {
        return;
      }
      setPos(computePosition(getAnchorRect()));
    };
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
    };
  }, [getAnchorRect]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (panelRef.current?.contains(target)) return;
      if (target?.closest?.('[data-mcp-tools-trigger]')) return;
      onClose();
    };
    const timer = setTimeout(() => document.addEventListener('mousedown', onMouseDown), 10);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [onClose]);

  return createPortal(
    <div
      id="mcp-tools-flyout"
      ref={panelRef}
      role="dialog"
      aria-label="MCP Tools"
      className={`mcp-tools-flyout mcp-tools-flyout--${pos.up ? 'up' : 'down'}${isDark ? ' is-dark' : ''}`}
      style={{
        left: pos.left,
        top: pos.top,
        bottom: pos.bottom,
        maxHeight: pos.maxHeight,
        background: isDark ? '#2d2d2d' : '#ffffff',
        border: `1px solid ${isDark ? '#444' : '#dadce0'}`,
        boxShadow: isDark
          ? '0 12px 32px rgba(0,0,0,0.45), 0 4px 12px rgba(0,0,0,0.30), 0 1px 3px rgba(0,0,0,0.25)'
          : '0 12px 32px rgba(60,64,67,0.16), 0 4px 12px rgba(60,64,67,0.08), 0 1px 3px rgba(60,64,67,0.06)',
      }}
      onMouseEnter={onPointerEnter}
      onMouseLeave={onPointerLeave}>
      <McpToolsPanelContent isDark={isDark} />
    </div>,
    document.body,
  );
};

export default McpToolsFlyout;
