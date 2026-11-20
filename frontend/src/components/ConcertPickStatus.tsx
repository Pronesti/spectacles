import { Button } from 'react-aria-components'
export function ConcertPickStatus({ loading, quiet = false, error, onRetry, onCancel, manualAction }: { loading: boolean; quiet?: boolean; error: string; onRetry: () => void; onCancel: () => void; manualAction?: () => void }) {
  if (error) return <div role="alert" className="concert-pick-status concert-pick-error"><p>{error}</p><div><Button type="button" className="text-button" onPress={onRetry}>Try again</Button>{manualAction && <Button type="button" className="text-button" onPress={manualAction}>Use available details</Button>}<Button type="button" className="text-button" onPress={onCancel}>Cancel</Button></div></div>
  if (loading && !quiet) return <p role="status" className="concert-pick-status"><span className="spinner" aria-hidden="true" />Loading concert details…</p>
  return null
}
