import { useContext, useEffect, useState, type ComponentProps } from 'react'
import { playApi } from '../services/play-api'
import { SessionChecksContext } from './SessionChecksContext'
import { canAccessStudentAssessments } from './studio-access'

export function StudentAssessmentsLink({ href = '/?game=arcade&view=assessments', children, ...props }: ComponentProps<'a'>) {
  const sessionChecksEnabled = useContext(SessionChecksContext)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!sessionChecksEnabled) return
    let active = true
    void playApi.session().then((session) => {
      if (active) setVisible(canAccessStudentAssessments(session))
    }).catch(() => {
      if (active) setVisible(false)
    })
    return () => { active = false }
  }, [sessionChecksEnabled])

  if (!visible) return null

  return <a {...props} href={href}>{children}</a>
}
