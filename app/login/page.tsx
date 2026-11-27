import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import AuthForm from '@/components/AuthForm'

export default async function LoginPage() {
  const session = await getSession()
  if (session) redirect('/chat')

  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <AuthForm />
    </main>
  )
}
