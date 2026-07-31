'use client'

import { useEffect, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { TextInput } from '@mantine/core'
import { Search } from 'lucide-react'

type PreviewSearchInputProps = {
  initialSearch?: string
}

export function PreviewSearchInput({ initialSearch = '' }: PreviewSearchInputProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [value, setValue] = useState(initialSearch)

  useEffect(() => {
    setValue(initialSearch)
  }, [initialSearch])

  const handleChange = (nextValue: string) => {
    setValue(nextValue)

    const params = new URLSearchParams(searchParams.toString())
    const normalizedValue = nextValue.trim()

    if (normalizedValue) {
      params.set('search', normalizedValue)
    } else {
      params.delete('search')
    }

    const query = params.toString()
    router.replace(query ? `${pathname}?${query}` : pathname)
  }

  return (
    <TextInput
      placeholder="Search by reference, description, particulars, from, or to..."
      leftSection={<Search size={16} />}
      value={value}
      onChange={(event) => handleChange(event.currentTarget.value)}
      size="sm"
      style={{ flex: 1 }}
    />
  )
}
