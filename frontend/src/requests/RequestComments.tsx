import { useState, type FormEvent } from 'react'
import { Alert } from '../components/Alert'
import { Button } from '../components/Button'
import { DateTime } from '../components/DateTime'
import { TextAreaField } from '../components/fields'
import { LoadError, Loading } from '../components/LoadState'
import { useAddComment, useComments } from './requests'

/** The conversation between the owner and the admins. It stays open after the request is closed. */
export function RequestComments({ id }: { id: string }) {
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
                <li key={comment.id} className="rounded-2xl border border-slate-200 bg-surface px-4 py-3">
                  <span className="flex flex-wrap justify-between gap-x-4">
                    <span className="min-w-0 font-semibold break-words text-heading">{comment.author}</span>
                    <DateTime value={comment.createdAt} />
                  </span>
                  <p className="mt-1 break-words whitespace-pre-wrap text-heading">{comment.text}</p>
                </li>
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
