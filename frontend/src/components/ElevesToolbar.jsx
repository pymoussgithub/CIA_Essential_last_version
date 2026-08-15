import { Fragment } from 'react'
import MenuDropdown from './MenuButton2'

export default function ElevesToolbar({
  totalCount,
  filteredCount,
  selectedInFilteredCount,
  selectedTotalCount,
  activeFilterCount,
  filterChips = [],
  onOpenFilters,
  semaineId,
  onImport,
  refreshState,
  onRefresh,
  onAddEleve,
  onDeleteEleve,
  canDeleteEleve,
  undoStackLength,
  undoBusy,
  onUndo,
  onClearSelection,
}) {
  const menuItems = [
    {
      label: 'Importer une autre semaine',
      icon: '📊',
      onClick: onImport,
      disabled: !semaineId,
    },
    {
      label: 'Actualiser le tableau',
      icon: '🔄',
      onClick: onRefresh,
      disabled: refreshState === 'spinning',
    },
    {
      label: 'Ajouter un élève',
      icon: '➕',
      onClick: onAddEleve,
      disabled: !semaineId,
    },
    {
      label: 'Supprimer un élève',
      icon: '🗑️',
      onClick: onDeleteEleve,
      destructive: true,
      disabled: !canDeleteEleve,
    },
    { type: 'separator' },
    {
      label: 'Filtres',
      icon: '🔍',
      onClick: onOpenFilters,
      badge: activeFilterCount > 0 ? activeFilterCount : undefined,
    },
    {
      label: 'Annuler dernière action',
      icon: '↩️',
      onClick: onUndo,
      disabled: undoStackLength === 0 || undoBusy,
    },
    {
      label: 'Tout décocher',
      icon: '☐',
      onClick: onClearSelection,
      disabled: selectedTotalCount === 0,
    },
  ]

  return (
    <header className="eleves-window-header">
      <div className="eleves-header-bar">
        <div
          className="eleves-stag-summary"
          title="Total dans la semaine · affichés via les filtres · cochés dans le tableau"
        >
          <div className="eleves-stag-summary__brand">
            <span className="eleves-stag-summary__label">Stagiaires</span>
          </div>
          <div className="eleves-stag-summary__metrics">
            <div className="eleves-stag-summary__stat eleves-stag-summary__stat--total">
              <span className="eleves-stag-summary__num">{totalCount}</span>
              <span className="eleves-stag-summary__txt">total</span>
            </div>
            <span className="eleves-stag-summary__sep" aria-hidden="true" />
            <div className="eleves-stag-summary__stat">
              <span className="eleves-stag-summary__num">{filteredCount}</span>
              <span className="eleves-stag-summary__txt">
                affiché{filteredCount > 1 ? 's' : ''} via les filtres
              </span>
            </div>
            <span className="eleves-stag-summary__sep" aria-hidden="true" />
            <div
              className={`eleves-stag-summary__stat${selectedTotalCount > 0 ? ' eleves-stag-summary__stat--active' : ''}`}
            >
              <span className="eleves-stag-summary__num">{selectedInFilteredCount}</span>
              <span className="eleves-stag-summary__txt">
                coché{selectedInFilteredCount > 1 ? 's' : ''}
              </span>
            </div>
          </div>
        </div>
        <div className="eleves-stag-summary eleves-filters-summary">
          <button
            type="button"
            className={`eleves-stag-summary__brand eleves-filters-summary__brand-btn${activeFilterCount > 0 ? ' eleves-filters-summary__brand-btn--active' : ''}`}
            onClick={onOpenFilters}
            title="Ouvrir les filtres"
            aria-label={`Ouvrir les filtres${activeFilterCount > 0 ? ` (${activeFilterCount} actif${activeFilterCount > 1 ? 's' : ''})` : ''}`}
          >
            <span className="eleves-stag-summary__label">Filtres</span>
            <span className="eleves-filters-summary__brand-badge">{activeFilterCount}</span>
          </button>
          <div className="eleves-stag-summary__metrics">
            {filterChips.length > 0 ? (
              filterChips.map((chip, index) => (
                <Fragment key={chip.key}>
                  {index > 0 ? <span className="eleves-stag-summary__sep" aria-hidden="true" /> : null}
                  <button
                    type="button"
                    className="eleves-stag-summary__stat eleves-filters-summary__chip"
                    onClick={chip.onRemove}
                    title={`Retirer : ${chip.label}`}
                    aria-label={`Retirer le filtre ${chip.label}`}
                  >
                    <span className="eleves-stag-summary__txt">{chip.label}</span>
                  </button>
                </Fragment>
              ))
            ) : (
              <span className="eleves-stag-summary__stat eleves-filters-summary__empty">
                <span className="eleves-stag-summary__txt">Aucun</span>
              </span>
            )}
          </div>
        </div>
        <div className="eleves-header-menu-btn">
          <MenuDropdown
            title="Menu Eleves"
            showMatrixBadge={false}
            items={menuItems}
          />
        </div>
      </div>
    </header>
  )
}
