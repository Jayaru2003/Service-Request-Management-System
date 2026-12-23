import { useState } from 'react'
import { useCurrentUser } from '../auth/useAuth'
import { Alert } from '../components/Alert'
import { ButtonLink } from '../components/Button'
import { SelectField } from '../components/fields'
import { FilterForm } from '../components/FilterForm'
import { Icon } from '../components/Icon'
import { Page } from '../components/Page'
import { PagedList } from '../components/PagedList'
import { submitOnChange } from '../components/submitOnChange'
import { useListParams } from '../components/useListParams'
import { UserList } from '../users/UserList'
import { createTemporaryPassword } from '../users/temporaryPassword'
import {
  ROLES,
  useResetPassword,
  useUpdateUser,
  useUsers,
  type Account,
  type AccountChange,
} from '../users/users'

export function UsersPage() {
  const { data: currentUser } = useCurrentUser()
  const { params, filters, isFiltered, setFilters, setPage } = useListParams(['search', 'role', 'active'])
  const users = useUsers(params)
  const update = useUpdateUser()
  const reset = useResetPassword()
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

  const resetPassword = (account: Account) => {
    setResult(undefined)
    const password = createTemporaryPassword()
    reset.mutate(
      { id: account.id, password },
      {
        onSuccess: () =>
          setResult({
            kind: 'success',
            text: `The new temporary password for ${account.name} is: ${password} (share it privately, it is not shown again)`,
          }),
        onError: (error) =>
          setResult({ kind: 'error', text: `The password of ${account.name} was not reset. ${error.message}` }),
      },
    )
  }

  return (
    <Page
      title="Users"
      actions={
        <ButtonLink to="/admin/users/new">
          <Icon name="plus" />
          Create user
        </ButtonLink>
      }
    >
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
              disabled={update.isPending || reset.isPending}
              onChange={change}
              onResetPassword={resetPassword}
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
