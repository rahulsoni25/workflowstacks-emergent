import SocialAuditClient from './SocialAuditClient'

export const metadata = {
  title: 'Free Social Media Audit + 30-Day Content Calendar | WorkflowStacks',
  description:
    'Paste your Instagram, TikTok, YouTube or LinkedIn link. Get an A–F grade on verified numbers, a complete strategy, reel, story and carousel ideas, a creator plan and a 30-day content calendar you can download.',
  alternates: { canonical: '/social-audit' },
  openGraph: {
    title: 'Free Social Media Audit + 30-Day Content Calendar',
    description: 'Grade your social accounts and get a strategy and content calendar in about two minutes.',
    url: '/social-audit',
  },
}

export default function SocialAuditPage() {
  return <SocialAuditClient />
}
