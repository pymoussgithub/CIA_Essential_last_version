export const MAX_ELEVES_PAR_CLASSE = 17

export function findClasseInEcoles(classesData, classeId) {
  if (!classeId) return null
  for (const ecole of classesData || []) {
    const found = (ecole.classes || []).find((c) => c.id === classeId)
    if (found) return found
  }
  return null
}

/** Nombre d'élèves qui rejoindraient la classe (hors déjà affectés à cette classe). */
export function countIncomingToClasse(elevesList, targetClasseId, studentIds) {
  if (targetClasseId == null) return 0
  return studentIds.filter((id) => {
    const e = elevesList.find((ev) => ev.id === id)
    if (!e) return true
    return e.classe_id !== targetClasseId && e.classe_ci_id !== targetClasseId
  }).length
}

/**
 * Retourne les infos du blocage capacité, ou null si l'assignation est autorisée.
 */
export function getClasseCapacityBlockInfo(classesData, elevesList, targetClasseId, studentIds) {
  if (targetClasseId == null) return null
  const classe = findClasseInEcoles(classesData, targetClasseId)
  const current = classe?.nb_eleves ?? 0
  const incoming = countIncomingToClasse(elevesList, targetClasseId, studentIds)
  const after = current + incoming
  if (after > MAX_ELEVES_PAR_CLASSE) {
    return {
      nomSalle: classe?.nom_salle ?? '—',
      current,
      incoming,
      after,
      max: MAX_ELEVES_PAR_CLASSE,
    }
  }
  return null
}
