import { Button } from '@/app/(app)/components/Button'
import { auth } from '@/app/(app)/lib/auth'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { headers as getHeaders } from 'next/headers'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import styles from './page.module.css'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const session = await auth.api.getSession({
    headers: await getHeaders(),
  })

  if (session) {
    redirect('/app')
  }

  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <header className={styles.header}>
          <Link className={styles.brand} href="/" aria-label="Richland home">
            <span className={styles['brand__mark']} aria-hidden="true">
              r.
            </span>
            <span>richland</span>
          </Link>
          <Link className={styles['header__link']} href="/login">
            Sign in <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </header>

        <div className={styles['hero__content']}>
          <p className={styles.eyebrow}>
            <span /> Construction / Farming / Supplies
          </p>
          <h1>richland.</h1>
          <p className={styles['hero__heading']}>Grounded in work that builds and grows.</p>
          <p className={styles['hero__description']}>
            Bringing together businesses in construction, farming, and supplies. Our new website is
            coming soon.
          </p>
          <Button className={styles['hero__button']} href="/login" label="Go to your workspace" />
        </div>

        <div className={styles['hero__bottom']}>
          <span>Built on hard work. Growing for the future.</span>
          <ArrowDownRight size={20} aria-hidden="true" />
        </div>
      </section>
      <footer className={styles.footer}>
        <span>richland.</span>
        <span>construction. farming. supplies.</span>
      </footer>
    </main>
  )
}
