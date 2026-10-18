import { useContext, useId, useLayoutEffect } from 'react'
import { PageLoadingContext } from '../ui/PageLoadingContext'

export function PageLoading() {
  const setLoading = useContext(PageLoadingContext)
  const id = useId()
  if (!setLoading) throw new Error('PageLoadingProvider diperlukan.')

  useLayoutEffect(() => {
    setLoading(id, true)
    return () => setLoading(id, false)
  }, [id, setLoading])

  return null
}
