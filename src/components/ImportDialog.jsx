import { useState, useRef } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Upload, Download, CheckCircle, AlertCircle, SkipForward } from 'lucide-react'

function api(path, opts = {}) {
  return fetch(path, { credentials: 'include', ...opts })
}

export function ImportDialog({ open, onClose, title, templatePath, uploadPath, onSuccess }) {
  const [file, setFile] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [errors, setErrors] = useState(null)
  const [result, setResult] = useState(null)
  const inputRef = useRef(null)

  function reset() {
    setFile(null)
    setErrors(null)
    setResult(null)
  }

  function handleClose() {
    reset()
    onClose()
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!file) return

    setSubmitting(true)
    setErrors(null)
    setResult(null)

    try {
      const formData = new FormData()
      formData.append('file', file)

      const res = await api(uploadPath, { method: 'POST', body: formData })
      const data = await res.json()

      if (!res.ok) {
        if (data.errors) {
          setErrors(data.errors)
        } else {
          setErrors([{ row: null, field: null, message: data.error || 'Upload failed' }])
        }
      } else {
        setResult(data)
        onSuccess?.()
      }
    } finally {
      setSubmitting(false)
    }
  }

  const createdEntities = result ? Object.entries(result.created || {})
    .filter(([, names]) => names.length > 0) : []

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) handleClose() }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        {!result ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Download className="w-4 h-4 shrink-0" />
              <span>
                Download the{' '}
                <a href={templatePath} download className="underline text-foreground hover:text-primary">
                  CSV template
                </a>
                , fill it in, then upload below.
              </span>
            </div>

            <div
              className="border-2 border-dashed rounded-lg p-6 text-center cursor-pointer hover:border-primary transition-colors"
              onClick={() => inputRef.current?.click()}
            >
              <Upload className="w-6 h-6 mx-auto mb-2 text-muted-foreground" />
              {file ? (
                <p className="text-sm font-medium">{file.name}</p>
              ) : (
                <p className="text-sm text-muted-foreground">Click to select a CSV file</p>
              )}
              <input
                ref={inputRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={e => { setFile(e.target.files[0] || null); setErrors(null) }}
              />
            </div>

            {errors && (
              <div className="bg-destructive/10 rounded-md p-3 space-y-1 max-h-48 overflow-y-auto">
                <p className="text-sm font-medium text-destructive flex items-center gap-1">
                  <AlertCircle className="w-4 h-4" />
                  {errors.length} error{errors.length !== 1 ? 's' : ''} found — fix your CSV and re-upload
                </p>
                {errors.map((err, i) => (
                  <p key={i} className="text-xs text-destructive">
                    {err.row != null ? <span className="font-medium">Row {err.row}: </span> : null}
                    {err.field ? <span className="font-medium">{err.field} — </span> : null}
                    {err.message}
                  </p>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={handleClose}>Cancel</Button>
              <Button type="submit" disabled={!file || submitting}>
                {submitting ? 'Importing…' : 'Import'}
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="flex items-start gap-3 bg-green-50 rounded-md p-3">
              <CheckCircle className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-green-800">
                  {result.imported} record{result.imported !== 1 ? 's' : ''} imported successfully
                </p>
              </div>
            </div>

            {result.skipped > 0 && (
              <div className="flex items-start gap-3 bg-amber-50 rounded-md p-3">
                <SkipForward className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-amber-800">
                    {result.skipped} duplicate{result.skipped !== 1 ? 's' : ''} skipped
                  </p>
                  <p className="text-xs text-amber-700 mt-0.5">Rows: {result.skippedRows.join(', ')}</p>
                </div>
              </div>
            )}

            {createdEntities.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium">New entries created:</p>
                {createdEntities.map(([type, names]) => (
                  <div key={type} className="text-sm">
                    <span className="capitalize font-medium text-muted-foreground">{type.replace(/([A-Z])/g, ' $1').trim()}: </span>
                    {names.join(', ')}
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end">
              <Button onClick={handleClose}>Done</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
