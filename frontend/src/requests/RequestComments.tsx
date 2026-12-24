import { useState, type FormEvent } from 'react'
import type { User } from '../auth/useAuth'
import { Alert } from '../components/Alert'
import { Avatar } from '../components/Avatar'
import { Badge } from '../components/Badge'
import { Button } from '../components/Button'
import { DateTime } from '../components/DateTime'
import { TextAreaField } from '../components/fields'
import { LoadError, Loading } from '../components/LoadState'
import { useAddComment, useComments, type Comment, type ServiceRequest } from './requests'

/** The conversation between the owner and the admins. It stays open after the request is closed. */
export function RequestComments({ request, id, user }: { request: ServiceRequest; id: string; user: User }) {
  const isOwner = request.owner.id === user.id
  const { data: comments, error, refetch, isFetching } = useComments(id)
  const add = useAddComment(id)
  const [text, setText] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (text.trim()) add.mutate(text.trim(), { onSuccess: () => setText('') })
  }

  return (
    <section className="space-y-4">
      <h2 id="comments" className="text-xl font-bold tracking-tight text-heading">
        Comments
      </h2>
      {comments ? (
        <>
          {comments.length === 0 ? (
            <p>There are no comments yet.</p>
          ) : (
            <ul aria-labelledby="comments" className="space-y-3 text-sm">
              {comments.map((comment) => (
                <Message key={comment.id} comment={comment} isOwnSide={comment.byOwner === isOwner} />
              ))}
            </ul>
          )}
          <form onSubmit={submit} className="max-w-2xl space-y-3">
            {add.error && <Alert>Your comment was not added. {add.error.message}</Alert>}
            <TextAreaField
              label="Add a comment"
              hint="Up to 2000 characters."
              rows={3}
              maxLength={2000}
              required
              readOnly={add.isPending}
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
            <Button type="submit" disabled={add.isPending}>
              {add.isPending ? 'Sending…' : 'Send comment'}
            </Button>
          </form>
        </>
      ) : error ? (
        <LoadError error={error} onRetry={() => refetch()} isRetrying={isFetching} />
      ) : (
        <Loading />
      )}
    </section>
  )
}

/** The reader's own side is on the right, as in a chat. For an admin that is everyone from support. */
function Message({ comment, isOwnSide }: { comment: Comment; isOwnSide: boolean }) {
  return (
    <li className={`flex items-start gap-3 ${isOwnSide ? 'flex-row-reverse' : ''}`}>
      <Avatar name={comment.author} />
      <div
        className={`max-w-[85%] min-w-0 rounded-2xl border border-slate-200 px-4 py-3 ${isOwnSide ? 'rounded-tr-sm bg-brand-50' : 'rounded-tl-sm bg-surface'}`}
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="min-w-0 font-semibold break-words text-heading">{comment.author}</span>
          {comment.byOwner === false && <Badge color="blue">Support</Badge>}
          <DateTime value={comment.createdAt} />
        </div>
        <p className="mt-1 break-words whitespace-pre-wrap text-heading">{comment.text}</p>
      </div>
    </li>
  )
}
