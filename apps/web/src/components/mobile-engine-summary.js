import { Fragment, createElement } from 'react';
import { Target } from 'lucide-react';

// Pure view model for the mobile `/review` engine row. Forced plies have no
// meaningful "best" move (the played move is the only legal move), so the
// "Best <san>" label and the "Best" toggle are suppressed just like desktop.
export function mobileEngineBestView({
  selectedRecord,
  selectedType,
  isProgressiveMove,
  bestArrow,
  mobileBestSan,
  threatBadge,
  keyMomentsCount,
  recordsCount
}) {
  if (!selectedRecord) {
    const count = Number(keyMomentsCount) || 0;
    const label = count
      ? `${count} key ${count === 1 ? 'moment' : 'moments'}`
      : `${Number(recordsCount) || 0} plies`;
    return { kind: 'summary', label };
  }
  if (selectedType === 'forced') {
    return { kind: 'forced', label: 'Only legal move' };
  }
  if (isProgressiveMove) {
    if (bestArrow && mobileBestSan) {
      return { kind: 'best', label: 'Best', san: mobileBestSan };
    }
    return { kind: 'threat', label: threatBadge || 'Opponent threat' };
  }
  if (mobileBestSan) {
    return { kind: 'best', label: 'Best', san: mobileBestSan };
  }
  return { kind: 'played', label: selectedType === 'book' ? 'Book theory' : 'Played move' };
}

export function MobileEngineRow({
  selectedRecord,
  selectedType,
  isProgressiveMove,
  bestArrow,
  mobileBestSan,
  threatBadge,
  canShowBest,
  keyMomentsCount,
  recordsCount,
  retryableSelected,
  nextMistake,
  onToggleBest,
  onRetry,
  onNextMistake
}) {
  if (!selectedRecord && !(nextMistake >= 0)) return null;
  const view = mobileEngineBestView({
    selectedRecord,
    selectedType,
    isProgressiveMove,
    bestArrow,
    mobileBestSan,
    threatBadge,
    keyMomentsCount,
    recordsCount
  });
  const showBestToggle = Boolean(selectedRecord) && Boolean(canShowBest)
    && selectedType !== 'forced' && view.kind !== 'forced';
  const toggleLabel = isProgressiveMove
    ? (bestArrow ? 'Hide Best' : 'Show Best Move')
    : 'Best';
  const bestContent = view.kind === 'best'
    ? createElement(Fragment, null, createElement('span', null, view.label), createElement('strong', null, view.san))
    : createElement('span', null, view.label);
  return createElement(
    'div',
    { className: 'analysis-mobile-engine', 'data-testid': 'analysis-mobile-engine' },
    createElement('div', { className: 'analysis-mobile-engine-best' }, bestContent),
    createElement(
      'div',
      { className: 'analysis-mobile-engine-actions' },
      showBestToggle && createElement(
        'button',
        {
          type: 'button',
          className: isProgressiveMove
            ? `coach-best-pill is-mobile${bestArrow ? ' is-revealed' : ''}`
            : `analysis-mobile-action${bestArrow ? ' is-active' : ''}`,
          'data-testid': 'mobile-best-toggle',
          'aria-pressed': bestArrow,
          onClick: onToggleBest
        },
        createElement(Target, { size: 13, 'aria-hidden': 'true' }),
        createElement('span', null, toggleLabel)
      ),
      selectedRecord && retryableSelected && createElement(
        'button',
        {
          type: 'button',
          className: 'analysis-mobile-action is-primary',
          'data-testid': 'mobile-retry',
          onClick: onRetry
        },
        createElement('span', null, 'Retry')
      ),
      nextMistake >= 0 && createElement(
        'button',
        {
          type: 'button',
          className: `analysis-mobile-action${!selectedRecord || !retryableSelected ? ' is-primary' : ''}`,
          'data-testid': 'mobile-next-mistake',
          onClick: onNextMistake
        },
        createElement('span', null, 'Next mistake')
      )
    )
  );
}
