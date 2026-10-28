import { useState } from 'react'
import { PublicApiError } from '../../api/client'
import {
  createAdminCatalogContentVersion,
  createAdminCatalogMovieVersion,
  transitionAdminCatalogContent,
  transitionAdminCatalogMovie,
} from '../../api/admin'
import type { CatalogMovieStatus, AdminPermission } from '../../api/admin'
import type { AdminCatalogWorkflowCommand } from '@cineverse/contracts'

type WorkflowAction = AdminCatalogWorkflowCommand['action']

export function CatalogWorkflowActions({
  recordId,
  recordType,
  status,
  updatedAt,
  permissions,
  onRefresh,
}: {
  recordId: string
  recordType: 'movie' | 'content'
  status: CatalogMovieStatus
  updatedAt: string
  permissions: AdminPermission[]
  onRefresh: () => void
}) {
  const [action, setAction] = useState<WorkflowAction | 'create_version' | null>(null)
  const [reasonCode, setReasonCode] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const canEdit = permissions.includes('catalog.content.edit')
  const canReview = permissions.includes('catalog.content.review')
  const canPublish = permissions.includes('catalog.content.publish')
  const canArchive = permissions.includes('catalog.content.archive')
  const options: Array<{ action: WorkflowAction | 'create_version'; label: string }> = []

  if (status === 'draft' && canReview) {
    options.push({ action: 'submit_for_review', label: 'Submit for review' })
  }
  if (status === 'changes_requested' && canReview) {
    options.push({ action: 'submit_for_review', label: 'Resubmit for review' })
  }
  if (status === 'in_review') {
    if (canReview) options.push({ action: 'request_changes', label: 'Request changes' })
    if (canEdit) options.push({ action: 'return_to_draft', label: 'Return to draft' })
    if (canPublish) options.push({ action: 'publish', label: 'Publish' })
  }
  if (status === 'published') {
    if (canEdit) options.push({ action: 'create_version', label: 'Create new version' })
    if (canArchive) options.push({ action: 'archive', label: 'Archive' })
  }

  const intentLabel =
    action === 'create_version'
      ? 'Create a new draft version'
      : action
        ? (options.find((option) => option.action === action)?.label ?? 'Confirm workflow change')
        : ''
  const confirmationLabel =
    action === 'publish'
      ? 'I reviewed this record and approve publishing it.'
      : action === 'archive'
        ? 'I understand this immutable record will be archived.'
        : action === 'create_version'
          ? 'Create a separate draft and keep this published version unchanged.'
          : 'I understand this workflow change will be added to the audit history.'

  async function execute() {
    if (!action || !reasonCode.trim() || !confirmed) return
    setPending(true)
    setError('')
    setNotice('')
    try {
      if (action === 'create_version') {
        const result =
          recordType === 'movie'
            ? await createAdminCatalogMovieVersion(recordId, {
                expectedUpdatedAt: updatedAt,
                reasonCode: reasonCode.trim(),
              })
            : await createAdminCatalogContentVersion(recordId, {
                expectedUpdatedAt: updatedAt,
                reasonCode: reasonCode.trim(),
              })
        window.location.assign(
          `/admin/catalog/${recordType === 'movie' ? 'movies' : 'content'}/${encodeURIComponent(result.data.id)}/edit`,
        )
        return
      }
      const command: AdminCatalogWorkflowCommand = {
        action,
        expectedUpdatedAt: updatedAt,
        reasonCode: reasonCode.trim(),
      }
      if (recordType === 'movie') {
        await transitionAdminCatalogMovie(recordId, command)
      } else {
        await transitionAdminCatalogContent(recordId, command)
      }
      setNotice(`${intentLabel} completed.`)
      setAction(null)
      setReasonCode('')
      setConfirmed(false)
      onRefresh()
    } catch (reason) {
      setError(
        reason instanceof PublicApiError
          ? reason.message
          : 'The Catalog action could not be completed. Try again.',
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="rounded-2xl border border-[#ead9c8] bg-[#fffaf5] p-5">
      <h2 className="text-sm font-extrabold">Workflow actions</h2>
      <p className="mt-2 text-xs leading-5 text-[#6d6d77]">
        Each action uses a separate staff permission and is recorded in the Catalog audit history.
        Published versions remain unchanged; edits start in a new draft version.
      </p>
      {options.length ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {options.map((option) => (
            <button
              key={option.action}
              className={
                option.action === 'publish' || option.action === 'archive'
                  ? 'admin-button admin-button-primary'
                  : 'admin-button admin-button-secondary'
              }
              type="button"
              onClick={() => {
                setAction(option.action)
                setReasonCode('')
                setConfirmed(false)
                setError('')
                setNotice('')
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : (
        <p className="mt-3 text-xs text-[#777781]">
          No workflow action is available for this status and your current permissions.
        </p>
      )}
      {action && (
        <div className="mt-4 rounded-xl border border-[#ead9c8] bg-white p-4">
          <h3 className="text-xs font-extrabold">{intentLabel}</h3>
          <label className="mt-3 block text-xs font-bold">
            Approved reason code
            <input
              className="mt-1.5 block h-10 w-full rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#e36e13] focus:ring-2 focus:ring-[#e36e13]/15"
              value={reasonCode}
              onChange={(event) => setReasonCode(event.target.value)}
              maxLength={80}
              pattern="[A-Za-z0-9._:-]{1,80}"
              autoComplete="off"
              required
            />
          </label>
          <label className="mt-3 flex items-start gap-2 text-xs leading-5 text-[#55555f]">
            <input
              className="mt-0.5 accent-[#e36e13]"
              type="checkbox"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
            />
            <span>{confirmationLabel}</span>
          </label>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              className="admin-button admin-button-primary"
              type="button"
              disabled={pending || !reasonCode.trim() || !confirmed}
              onClick={() => void execute()}
            >
              {pending ? 'Saving…' : `Confirm ${intentLabel.toLowerCase()}`}
            </button>
            <button
              className="admin-button admin-button-secondary"
              type="button"
              disabled={pending}
              onClick={() => setAction(null)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {error && (
        <p className="mt-3 text-xs text-red-700" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="mt-3 text-xs text-green-800" role="status">
          {notice}
        </p>
      )}
    </section>
  )
}
