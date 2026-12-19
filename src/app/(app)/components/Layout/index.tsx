'use client'

import {
  ActionIcon,
  AppShell,
  Button,
  Group,
  Menu,
  Text,
  useComputedColorScheme,
  useMantineColorScheme,
  Badge,
  Stack,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { LogOut, Menu as MenuIcon, Moon, Sun, UserCircle, X } from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import classes from './index.module.css'
import { Logo } from '@/app/(app)/components/Logo'
import { Navbar } from '@/app/(app)/components/Navbar'
import { useAuth } from '@/app/providers/Auth'
import { getSession } from '@/app/(app)/lib/auth-client'
import { useEffect, useState } from 'react'
import { UserPreference, UserRole } from '~/payload-types'
import { useMutation, useQuery } from '@tanstack/react-query'

type LayoutProps = {
  children: React.ReactNode
  userPreferences?: Partial<UserPreference>
}

export default function Layout({ children, userPreferences }: LayoutProps) {
  const { user } = useAuth()
  const [isExpanded, setIsExpanded] = useState<boolean>(
    userPreferences?.sidenavState !== 'collapsed',
  )
  const [opened, { toggle: toggleMobileNavbar, close: closeMobileNavbar }] = useDisclosure()
  const router = useRouter()
  const pathname = usePathname()
  const { setColorScheme } = useMantineColorScheme()
  const colorScheme = useComputedColorScheme('light')
  const mobileBreakpoint = 'sm'
  const { data: session, refetch: checkSession } = useQuery({
    queryKey: ['app-session'],
    queryFn: async () => {
      const { data, error } = await getSession({ query: { disableRefresh: true } })
      if (error) throw error
      return data
    },
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  })

  useEffect(() => {
    void checkSession()
  }, [pathname, checkSession])

  const saveUserPreferences = async (newState: boolean) => {
    if (!userPreferences?.id || mutation.isPending) return
    await fetch(`/api/user-preferences/${userPreferences.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sidenavState: newState ? 'expanded' : 'collapsed',
      }),
    })
  }

  const mutation = useMutation({
    mutationFn: saveUserPreferences,
  })

  const handleToggleExpandCollapse = () => {
    setIsExpanded((prev) => {
      const newState = !prev
      mutation.mutate(newState)
      return newState
    })
  }

  const userName = user?.name?.trim()
  const userEmail = user?.email?.trim()
  const userUsername =
    user && 'username' in user && typeof user.username === 'string' ? user.username.trim() : ''
  const displayIdentity = userName || userEmail || userUsername || 'Unknown user'
  const firstResolvedRole = user?.userRoles?.find(
    (role): role is UserRole =>
      typeof role !== 'string' && Boolean(role?.label) && Boolean(role.label.trim()),
  )
  const displayRole = firstResolvedRole?.label?.trim() || 'User'

  return (
    <AppShell
      header={{ height: 56 }}
      navbar={{
        width: isExpanded ? 180 : 62,
        breakpoint: mobileBreakpoint,
        collapsed: { mobile: !opened },
      }}
      padding={{ base: 'md', lg: 'xl' }}
      transitionDuration={0}
    >
      <AppShell.Header className={classes.header}>
        <ActionIcon
          variant="transparent"
          onClick={() => router.push('/app')}
          className={classes.menuButton}
          w="auto"
        >
          <Logo />
        </ActionIcon>
        <div>
          <ActionIcon
            onClick={() => setColorScheme(colorScheme === 'light' ? 'dark' : 'light')}
            variant="default"
            size="lg"
            radius="sm"
            aria-label="Toggle color scheme"
          >
            <Sun size={16} className="light" />
            <Moon size={16} className="dark" />
          </ActionIcon>
          <Menu shadow="md" width={200}>
            <Menu.Target>
              <ActionIcon variant="default" size="lg" radius="sm" aria-label="Profile">
                <UserCircle size={16} />
              </ActionIcon>
            </Menu.Target>

            <Menu.Dropdown>
              <Menu.Label>
                <Stack gap="sm">
                  <Group gap="xxs" justify="space-between" align="center">
                    <Text size="md">{`${displayIdentity}`}</Text>
                    <Badge color="gray" variant="light">
                      {displayRole}
                    </Badge>
                  </Group>
                  <Button variant="default" size="xs" onClick={() => router.push('/app/user')}>
                    View Profile
                  </Button>
                </Stack>
              </Menu.Label>
              <Menu.Divider />
              <Menu.Item>
                <Group justify="space-between" align="center" gap="xs">
                  <Text>Logout</Text>
                  <LogOut size={12} />
                </Group>
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
          {/* <ActionIcon
            onClick={() => router.push('/app/user')}
            variant="default"
            size="lg"
            radius="sm"
            aria-label="Profile"
          >
            <UserCircle size={16} />
          </ActionIcon> */}
          <ActionIcon
            onClick={() => {
              toggleMobileNavbar()
              setIsExpanded(true)
            }}
            hiddenFrom="sm"
            variant="default"
            size="lg"
            radius="sm"
            aria-label="Toggle navigation"
          >
            <MenuIcon size={16} display={!opened ? 'block' : 'none'} />
            <X size={16} display={opened ? 'block' : 'none'} />
          </ActionIcon>
        </div>
      </AppShell.Header>
      <Navbar
        isExpanded={isExpanded}
        toggleExpandCollapse={handleToggleExpandCollapse}
        mobileBreakpoint={mobileBreakpoint}
        onNavigate={closeMobileNavbar}
        className={opened ? classes['navbar--mobile-open'] : undefined}
      />
      <AppShell.Main style={{ display: 'flex', flexDirection: 'column' }}>
        {session === null ? (
          <Stack align="flex-start" gap="sm">
            <Text>Your session has expired. Please log in again.</Text>
            <Button onClick={() => router.push('/login')}>Log in</Button>
          </Stack>
        ) : (
          children
        )}
      </AppShell.Main>
    </AppShell>
  )
}
