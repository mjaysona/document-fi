type NamedEntity = { id: string; name: string }
type Project = NamedEntity & { clientId?: string }

function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase()
}

export function matchReceiptEntities(params: {
  names: (string | undefined)[]
  clients: NamedEntity[]
  projects: Project[]
}): { clientId?: string; projectId?: string } {
  const names = new Set(
    params.names.filter((name): name is string => Boolean(name)).map(normalizeName),
  )
  names.delete('')

  const matchingClients = params.clients.filter((client) => names.has(normalizeName(client.name)))
  const matchingProjects = params.projects.filter((project) =>
    names.has(normalizeName(project.name)),
  )
  const client = matchingClients.length === 1 ? matchingClients[0] : undefined
  const project = matchingProjects.length === 1 ? matchingProjects[0] : undefined

  if (matchingClients.length > 1) return {}
  if (project?.clientId && client && project.clientId !== client.id) return { clientId: client.id }
  if (project?.clientId && !params.clients.some((candidate) => candidate.id === project.clientId)) {
    return { clientId: client?.id }
  }

  return { clientId: client?.id ?? project?.clientId, projectId: project?.id }
}
