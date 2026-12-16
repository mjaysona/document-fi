'use client'

import { useEffect, useMemo, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Select } from '@mantine/core'

type ProjectFilterProps = {
  initialProjectId?: string | null
  options: Array<{ value: string; label: string }>
  onChange?: (value: string | null) => void
}

export function ProjectFilter({ initialProjectId, options, onChange }: ProjectFilterProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const [value, setValue] = useState<string | null>(initialProjectId || null)

  useEffect(() => {
    setValue(initialProjectId || null)
  }, [initialProjectId])

  const handleValueChange = (nextValue: string | null) => {
    setValue(nextValue)
    onChange?.(nextValue)
    const params = new URLSearchParams(searchParams.toString())
    if (nextValue) params.set('project', nextValue)
    else params.delete('project')
    const query = params.toString()
    router.push(query ? `${pathname}?${query}` : pathname)
  }

  return (
    <Select
      placeholder="All projects"
      label="Project"
      data={options}
      value={value}
      searchable
      clearable
      onChange={handleValueChange}
      size="sm"
    />
  )
}
