import type { User } from '../auth/useAuth'
import type { ServiceRequest } from './requests'

// These decide which buttons to show. The backend enforces the same rules.

export function canEdit(request: ServiceRequest, user: User): boolean {
  return request.owner.id === user.id && request.status === 'PENDING'
}

export function canAddFiles(request: ServiceRequest, user: User): boolean {
  return request.owner.id === user.id && (request.status === 'PENDING' || request.status === 'IN_PROGRESS')
}

export function canCancel(request: ServiceRequest): boolean {
  return request.status === 'PENDING' || request.status === 'IN_PROGRESS'
}
