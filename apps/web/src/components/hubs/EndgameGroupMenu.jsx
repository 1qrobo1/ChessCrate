import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Layers } from 'lucide-react';

export function EndgameGroupMenu({
  tree = [],
  totalCount = 0,
  activeGroup = 'all',
  activeMaterial = 'all',
  onSelect = () => {},
  testId = 'endgame-group-menu',
}) {
  const [expandedGroup, setExpandedGroup] = useState(() => (activeGroup !== 'all' ? activeGroup : ''));
  const [expandedOther, setExpandedOther] = useState('');

  useEffect(() => {
    if (activeGroup && activeGroup !== 'all') {
      setExpandedGroup(activeGroup);
    }
  }, [activeGroup]);

  const handleGroupClick = (groupId) => {
    setExpandedGroup((prev) => (prev === groupId ? '' : groupId));
  };

  return (
    <nav className="occ-eg-tree" aria-label="Endgame material groups" data-testid={testId}>
      <button
        type="button"
        className={`occ-eg-tree-root${activeGroup === 'all' && activeMaterial === 'all' ? ' is-active' : ''}`}
        aria-pressed={activeGroup === 'all' && activeMaterial === 'all'}
        onClick={() => onSelect('all', 'all')}
        data-testid={`${testId}-all`}
      >
        <span className="occ-eg-tree-left">
          <Layers size={15} aria-hidden="true" />
          <strong>All endgames</strong>
        </span>
        <span className="occ-eg-tree-count">{totalCount}</span>
      </button>

      {tree.map((group) => {
        const isOpen = expandedGroup === group.id;
        const isGroupActive = activeGroup === group.id;
        const showOther = expandedOther === group.id;
        return (
          <div className="occ-eg-tree-group" key={group.id}>
            <button
              type="button"
              className={`occ-eg-tree-header${isGroupActive ? ' is-group-active' : ''}`}
              aria-expanded={isOpen}
              data-testid={`${testId}-group-${group.id}`}
              onClick={() => handleGroupClick(group.id)}
            >
              <span className="occ-eg-tree-left">
                <span className="occ-eg-glyph" aria-hidden="true">{group.glyph}</span>
                <span>{group.label}</span>
              </span>
              <span className="occ-eg-tree-right">
                <span className="occ-eg-tree-count">{group.total}</span>
                {isOpen ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
              </span>
            </button>

            {isOpen && (
              <div className="occ-eg-tree-children">
                <button
                  type="button"
                  className={`occ-eg-tree-item${isGroupActive && activeMaterial === 'all' ? ' is-active' : ''}`}
                  aria-pressed={isGroupActive && activeMaterial === 'all'}
                  onClick={() => onSelect(group.id, 'all')}
                >
                  <span>All {group.label.toLowerCase()}</span>
                  <span className="occ-eg-tree-count">{group.total}</span>
                </button>

                {group.coreItems.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    className={`occ-eg-tree-item${activeMaterial === item.label ? ' is-active' : ''}`}
                    aria-pressed={activeMaterial === item.label}
                    data-testid={`${testId}-mat-${item.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                    onClick={() => onSelect(group.id, item.label)}
                  >
                    <span className="occ-eg-mat-label">
                      <span className="occ-eg-mat-icons" aria-hidden="true">{item.icons}</span>
                      <span className="occ-eg-mat-name">{item.label}</span>
                    </span>
                    <span className="occ-eg-tree-count">{item.count}</span>
                  </button>
                ))}

                {group.otherItems.length > 0 && (
                  <>
                    <button
                      type="button"
                      className={`occ-eg-tree-item is-other-toggle${activeMaterial === '__other__' && isGroupActive ? ' is-active' : ''}`}
                      aria-expanded={showOther}
                      data-testid={`${testId}-other-${group.id}`}
                      onClick={() => {
                        setExpandedOther((prev) => (prev === group.id ? '' : group.id));
                        onSelect(group.id, '__other__');
                      }}
                    >
                      <span>Other combinations</span>
                      <span className="occ-eg-tree-right">
                        <span className="occ-eg-tree-count">{group.otherTotal}</span>
                        {showOther ? <ChevronDown size={13} aria-hidden="true" /> : <ChevronRight size={13} aria-hidden="true" />}
                      </span>
                    </button>

                    {showOther && (
                      <div className="occ-eg-tree-sub">
                        {group.otherItems.map((item) => (
                          <button
                            key={item.label}
                            type="button"
                            className={`occ-eg-tree-item is-sub${activeMaterial === item.label ? ' is-active' : ''}`}
                            aria-pressed={activeMaterial === item.label}
                            data-testid={`${testId}-mat-${item.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                            onClick={() => onSelect(group.id, item.label)}
                          >
                            <span className="occ-eg-mat-label">
                              <span className="occ-eg-mat-icons" aria-hidden="true">{item.icons}</span>
                              <span className="occ-eg-mat-name">{item.label}</span>
                            </span>
                            <span className="occ-eg-tree-count">{item.count}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}
