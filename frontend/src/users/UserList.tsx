import { Avatar } from '../components/Avatar'
import { Badge } from '../components/Badge'
import { Button } from '../components/Button'
import { ConfirmAction } from '../components/ConfirmAction'
import { DateTime } from '../components/DateTime'
import { focusContent } from '../components/focus'
import { ROLES, type Account, type AccountChange } from './users'

type UserListProps = {
  accounts: Account[]
  /** The admin who is looking, to warn before they change themselves. */
  currentUserId?: number
  disabled: boolean
  onChange: (account: Account, change: AccountChange) => void
  onResetPassword: (account: Account) => void
}

export function UserList({ accounts, currentUserId, disabled, onChange, onResetPassword }: UserListProps) {
  return (
    <ul aria-label="Users" className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-surface text-sm">
      {accounts.map((account) => {
        const isSelf = account.id === currentUserId
        return (
          <li key={account.id} aria-label={account.name} className="flex flex-wrap items-center gap-x-6 gap-y-3 p-5">
            <Avatar name={account.name} className="size-11" />
            <div className="min-w-0 flex-1 basis-48">
              <p className="text-base font-semibold break-words text-heading">
                {account.name} {isSelf && <span className="font-normal text-slate-600">(you)</span>}
              </p>
              <p className="break-words">{account.email}</p>
              <p className="mt-1">
                Joined <DateTime value={account.createdAt} />
              </p>
            </div>
            <div className="flex gap-2">
              <Badge color={account.role === 'ADMIN' ? 'blue' : 'slate'}>{ROLES[account.role]}</Badge>
              <Badge color={account.active ? 'green' : 'amber'}>{account.active ? 'Active' : 'Deactivated'}</Badge>
            </div>
            <div className="flex flex-wrap gap-2">
              <RoleAction account={account} isSelf={isSelf} disabled={disabled} onChange={onChange} />
              {!isSelf && (
                <ConfirmAction
                  label="Reset password"
                  question={`Give ${account.name} a new temporary password? Their current one stops working and they will be logged out.`}
                  confirmLabel="Yes, reset it"
                  disabled={disabled}
                  onConfirm={() => onResetPassword(account)}
                />
              )}
              <ActiveAction account={account} isSelf={isSelf} disabled={disabled} onChange={onChange} />
            </div>
          </li>
        )
      })}
    </ul>
  )
}

type ActionProps = Pick<UserListProps, 'disabled' | 'onChange'> & { account: Account; isSelf: boolean }

function RoleAction({ account, isSelf, disabled, onChange }: ActionProps) {
  if (account.role === 'USER') {
    return (
      <ConfirmAction
        key="promote"
        label="Make admin"
        question={`Make ${account.name} an admin? They will see every request and manage all users.`}
        confirmLabel="Yes, make admin"
        disabled={disabled}
        onConfirm={() => onChange(account, { role: 'ADMIN' })}
      />
    )
  }
  return (
    <ConfirmAction
      key="demote"
      label="Remove admin role"
      question={
        isSelf
          ? 'Remove your own admin role? You will lose access to the admin pages at once.'
          : `Remove the admin role from ${account.name}? They will see only their own requests.`
      }
      confirmLabel="Yes, remove it"
      isDangerous
      disabled={disabled}
      onConfirm={() => onChange(account, { role: 'USER' })}
    />
  )
}

function ActiveAction({ account, isSelf, disabled, onChange }: ActionProps) {
  if (!account.active) {
    return (
      <Button
        variant="secondary"
        disabled={disabled}
        onClick={() => {
          focusContent()
          onChange(account, { active: true })
        }}
      >
        Activate
      </Button>
    )
  }
  return (
    <ConfirmAction
      label="Deactivate"
      question={
        isSelf
          ? 'Deactivate your own account? You will be logged out, and only another admin can let you back in.'
          : `Deactivate ${account.name}? They will be logged out at once and cannot log in again until you activate them.`
      }
      confirmLabel="Yes, deactivate"
      isDangerous
      disabled={disabled}
      onConfirm={() => onChange(account, { active: false })}
    />
  )
}
