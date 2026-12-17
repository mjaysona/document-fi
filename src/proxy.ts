import { getSessionCookie } from 'better-auth/cookies'
import { auth } from '@/app/(app)/lib/auth'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === '/login' && getSessionCookie(request)) {
    try {
      const session = await auth.api.getSession({ headers: request.headers })
      if (session) return NextResponse.redirect(new URL('/app', request.url))
    } catch (error) {
      console.error('Failed to check session in proxy:', error)
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/login'],
}
