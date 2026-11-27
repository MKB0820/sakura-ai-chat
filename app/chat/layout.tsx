import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { isArchiveSupported } from '@/lib/archive'
import ChatShell from '@/components/ChatShell'

export const dynamic = 'force-dynamic'

export default async function ChatLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await getSession()
  if (!session?.userId) redirect('/login')

  const conversations = await prisma.conversation.findMany({
    where: { userId: session.userId },
    orderBy: { updatedAt: 'desc' },
    take: 100,
    select: { id: true, title: true, personaId: true },
  })

  return (
    <ChatShell
      userEmail={session.email}
      conversations={conversations}
      archiveAvailable={isArchiveSupported()}
    >
      {children}
    </ChatShell>
  )
}
