import { useSearch } from '@tanstack/react-router'

import { AuthPage } from './auth-page'

export function SignIn() {
  const { redirect } = useSearch({ from: '/(auth)/sign-in' })
  return <AuthPage redirectTo={redirect} />
}
