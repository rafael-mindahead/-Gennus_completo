import { useBlocker } from 'react-router'

/** Protege navegações internas; reload/fechamento continuam no beforeunload do formulário. */
export function useUnsavedNavigation(unsaved: boolean) {
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    unsaved &&
    // Expiração de sessão e logout confirmado nunca devem ficar presos no formulário.
    nextLocation.pathname !== '/login' &&
    (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search),
  )

  return {
    blocked: blocker.state === 'blocked',
    cancel: () => { if (blocker.state === 'blocked') blocker.reset() },
    proceed: () => { if (blocker.state === 'blocked') blocker.proceed() },
  }
}
