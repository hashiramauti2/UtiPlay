const storageKey = 'utiplay:assessment-tab'
let tabKey: Promise<string> | undefined

function storedKey() {
  try {
    const key = sessionStorage.getItem(storageKey)
    return key && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(key) ? key : null
  }
  catch { return null }
}

function lockTabKey(key: string): Promise<string> {
  if (!navigator.locks) {
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
    return Promise.resolve(navigation?.type === 'reload' || navigation?.type === 'back_forward' ? key : crypto.randomUUID())
  }

  // A duplicated tab can inherit sessionStorage. Only one document may keep the inherited key.
  return new Promise(resolve => {
    void navigator.locks.request(storageKey + ':' + key, { ifAvailable: true }, lock => {
      if (!lock) { resolve(lockTabKey(crypto.randomUUID())); return }
      resolve(key)
      return new Promise<void>(() => {})
    }).catch(() => resolve(crypto.randomUUID()))
  })
}

export function assessmentTabKey() {
  tabKey ??= lockTabKey(storedKey() ?? crypto.randomUUID()).then(key => {
    try { sessionStorage.setItem(storageKey, key) } catch { /* This tab can still submit until it is reloaded. */ }
    return key
  })
  return tabKey
}
