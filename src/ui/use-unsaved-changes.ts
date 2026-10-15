import { useEffect, useId } from 'react'
import { useUi } from './UiContext'

export function useUnsavedChanges(dirty: boolean) {
  const id = useId()
  const { setDirty } = useUi()
  useEffect(() => {
    setDirty(id, dirty)
    return () => setDirty(id, false)
  }, [id, dirty, setDirty])
}
