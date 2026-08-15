const STORAGE_KEY = 'cia-dashboard-classes-order'

function loadAll() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved ? JSON.parse(saved) : {}
  } catch {
    return {}
  }
}

function saveAll(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

export function loadDashboardClassesOrder(semaineId, ecoleCle) {
  const all = loadAll()
  return all[semaineId]?.[ecoleCle] || null
}

export function saveDashboardClassesOrder(semaineId, ecoleCle, classeIds) {
  const all = loadAll()
  if (!all[semaineId]) all[semaineId] = {}
  all[semaineId][ecoleCle] = classeIds
  saveAll(all)
}

export function sortClassesForDashboard(classes, semaineId, ecoleCle) {
  const saved = loadDashboardClassesOrder(semaineId, ecoleCle)
  if (!saved || saved.length === 0) return classes

  const byId = new Map((classes || []).map((c) => [c.id, c]))
  const ordered = []
  const seen = new Set()

  saved.forEach((id) => {
    const c = byId.get(id)
    if (c) {
      ordered.push(c)
      seen.add(id)
    }
  })

  ;(classes || []).forEach((c) => {
    if (!seen.has(c.id)) ordered.push(c)
  })

  return ordered
}

export function insertDashboardClassBefore(allClasses, fromId, beforeId) {
  if (beforeId === fromId) return allClasses

  const list = [...(allClasses || [])]
  const fromIdx = list.findIndex((c) => c.id === fromId)
  if (fromIdx === -1) return allClasses

  const [moved] = list.splice(fromIdx, 1)

  if (beforeId === null) {
    list.push(moved)
    return list
  }

  const beforeIdx = list.findIndex((c) => c.id === beforeId)
  if (beforeIdx === -1) {
    list.push(moved)
    return list
  }

  list.splice(beforeIdx, 0, moved)
  return list
}
