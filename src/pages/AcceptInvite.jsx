import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

export default function AcceptInvite() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')

  const [invite, setInvite] = useState(null)
  const [error, setError] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)
  const [checkLoading, setCheckLoading] = useState(true)

  useEffect(() => {
    if (!token) { setError('No invitation token found.'); setCheckLoading(false); return }
    fetch(`/api/auth/check-invite?token=${token}`)
      .then(r => r.json())
      .then(data => {
        if (data.error) setError(data.error)
        else setInvite(data)
      })
      .finally(() => setCheckLoading(false))
  }, [token])

  async function handleSubmit(e) {
    e.preventDefault()
    if (invite.needs_password && password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    setError('')
    setSubmitting(true)
    const body = { token }
    if (invite.needs_password) body.password = password

    const r = await fetch('/api/auth/accept-invite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = await r.json()
    if (!r.ok) setError(data.error)
    else setDone(true)
    setSubmitting(false)
  }

  if (checkLoading) {
    return <PageShell><p className="text-sm text-muted-foreground">Checking invitation...</p></PageShell>
  }

  if (done) {
    return (
      <PageShell>
        <p className="text-sm text-green-600 mb-4">You've been added to the organization.</p>
        <Link to="/login"><Button className="w-full">Sign in</Button></Link>
      </PageShell>
    )
  }

  if (error && !invite) {
    return <PageShell><p className="text-sm text-destructive">{error}</p></PageShell>
  }

  return (
    <PageShell>
      <p className="text-sm mb-4">
        You've been invited to join <strong>{invite?.tenant_name}</strong>.
      </p>
      {error && (
        <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2 mb-4">{error}</p>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1">
          <label className="text-sm font-medium">Email</label>
          <input
            type="email"
            value={invite?.email || ''}
            readOnly
            className="w-full h-10 rounded-md border border-input bg-muted px-3 py-2 text-sm text-muted-foreground"
          />
        </div>
        {invite?.needs_password && (
          <>
            <div className="space-y-1">
              <label className="text-sm font-medium" htmlFor="password">Set password</label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                minLength={8}
                className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium" htmlFor="confirm">Confirm password</label>
              <input
                id="confirm"
                type="password"
                value={confirm}
                onChange={e => setConfirm(e.target.value)}
                required
                className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </>
        )}
        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? 'Accepting...' : 'Accept invitation'}
        </Button>
      </form>
    </PageShell>
  )
}

function PageShell({ children }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Accept invitation</CardTitle>
          <CardDescription>Budget &amp; Contract Manager</CardDescription>
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </div>
  )
}
