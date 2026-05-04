import { X, Download } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function Drawer({ open, onClose, title, summary, onExport, children }) {
  if (!open) return null
  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/40" onClick={onClose} />
      <div className="fixed right-0 top-0 z-50 h-full w-[680px] max-w-full bg-background shadow-xl flex flex-col">
        <div className="flex items-start justify-between border-b px-6 py-4 gap-4">
          <div className="min-w-0">
            <h3 className="font-semibold text-lg leading-tight">{title}</h3>
            {summary && <p className="text-sm text-muted-foreground mt-1">{summary}</p>}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onExport && (
              <Button variant="outline" size="sm" onClick={onExport} className="gap-1.5">
                <Download className="h-4 w-4" />
                Export CSV
              </Button>
            )}
            <button
              onClick={onClose}
              className="rounded-sm p-1 opacity-70 hover:opacity-100 hover:bg-muted transition-colors"
            >
              <X className="h-4 w-4" />
              <span className="sr-only">Close</span>
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-6">
          {children}
        </div>
      </div>
    </>
  )
}
