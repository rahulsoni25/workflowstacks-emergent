import ReportClient from './ReportClient'

// A buyer's private report. The link carries a secret token, so the page is
// kept out of search and sends no referrer to other sites.
export const metadata = {
  title: 'Your Customer Experience Scan | WorkflowStacks',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

export default function CxReportPage({ params }) {
  return (
    <div className="min-h-screen bg-neptune">
      <div className="container mx-auto px-4 py-12 max-w-4xl">
        <ReportClient id={params.id} />
      </div>
    </div>
  )
}
