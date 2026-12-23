import { useState } from 'react'
import { useCurrentUser } from '../auth/useAuth'
import { Alert } from '../components/Alert'
import { SelectField } from '../components/fields'
import { FilterForm } from '../components/FilterForm'
import { Page } from '../components/Page'
import { PagedList } from '../components/PagedList'
import { submitOnChange } from '../components/submitOnChange'
import { useListParams } from '../components/useListParams'
import { UserList } from '../users/UserList'
import { ROLES, useUpdateUser, useUsers, type Account, type AccountChange } from '../users/users'

export function UsersPage() {
  const { data: currentUser } = useCurrentUser()
  const { params, filters, isFiltered, setFilters, setPage } = useListParams(['search', 'role', 'active'])
  const users = useUsers(params)
  const update = useUpdateUser()
  const [result, setResult] = useState<{ kind: 'success' | 'error'; text: string }>()

  const change = (account: Account, accountChange: AccountChange) => {
    setResult(undefined)
    update.mutate(
      { id: account.id, change: accountChange },
      {
        onSuccess: () => setResult({ kind: 'success', text: describe(account.name, accountChange) }),
        onError: (error) =>
          setResult({ kind: 'error', text: `${account.name} was not changed. ${error.message}` }),
      },
    )
  }

  return (
    <Page title="Users">
      <div className="space-y-6">
        <FilterForm searchLabel="Search name or email" search={filters.search} onSubmit={setFilters}>
          <SelectField
            label="Role"
            name="role"
            emptyLabel="Any role"
            options={ROLES}
            value={filters.role ?? ''}
            onChange={submitOnChange}
          />
          <SelectField
            label="Account"
            name="active"
            emptyLabel="Any account"
            options={{ true: 'Active', false: 'Deactivated' }}
            value={filters.active ?? ''}
            onChange={submitOnChange}
          />
        </FilterForm>
        {result && <Alert kind={result.kind}>{result.text}</Alert>}
        <PagedList
          query={users}
          noun="users"
          isFiltered={isFiltered}
          onClearFilters={() => setFilters({})}
          onPageChange={setPage}
        >
          {(items) => (
            <UserList
              accounts={items}
              currentUserId={currentUser?.id}
              disabled={update.isPending}
              onChange={change}
            />
          )}
        </PagedList>
      </div>
    </Page>
  )
}

function describe(name: string, { role, active }: AccountChange): string {
  if (role) return role === 'ADMIN' ? `${name} is now an admin.` : `${name} is no longer an admin.`
  return active ? `${name} can log in again.` : `${name} was deactivated.`
}
