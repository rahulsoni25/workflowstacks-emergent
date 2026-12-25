import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import CookieSettingsButton from '@/components/CookieSettingsButton'

export const metadata = {
  title: 'Privacy Policy | WorkflowStacks',
  description: 'WorkflowStacks Privacy Policy. Learn how we collect, use, and protect your data on our AI skills marketplace.',
  alternates: { canonical: '/privacy' },
}

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-neptune">
      <header className="border-b border-teal-500/10 bg-slate-950/80 backdrop-blur-xl">
        <div className="container mx-auto px-4 py-4">
          <Link href="/"><Button variant="ghost" className="text-text-secondary hover:text-white hover:bg-white/5"><ArrowLeft className="w-4 h-4 mr-2" />Home</Button></Link>
        </div>
      </header>
      <div className="container mx-auto px-4 py-16 max-w-3xl">
        <h1 className="text-4xl font-bold text-white mb-8">Privacy Policy</h1>
        <div className="prose prose-invert max-w-none space-y-6">
          <p className="text-text-secondary leading-relaxed"><strong className="text-white">Effective Date:</strong> February 1, 2026</p>

          <section>
            <h2 className="text-2xl font-bold text-white mb-3">1. Information We Collect</h2>
            <p className="text-text-secondary leading-relaxed">We collect minimal data necessary to provide the Service:</p>
            <ul className="space-y-2 text-text-secondary mt-2">
              <li>• <strong className="text-white">Usage Data:</strong> Pages visited, features used, search queries</li>
              <li>• <strong className="text-white">Email:</strong> Only if you subscribe to our newsletter</li>
              <li>• <strong className="text-white">Agent Data:</strong> Goals and skill selections when building agents</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-white mb-3">2. How We Use Your Information</h2>
            <ul className="space-y-2 text-text-secondary">
              <li>• To provide and improve the Service</li>
              <li>• To send newsletter updates (with consent)</li>
              <li>• To analyze usage patterns and improve skill recommendations</li>
              <li>• We do NOT sell your data to third parties</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-white mb-3">3. Data Storage</h2>
            <p className="text-text-secondary leading-relaxed">Your data is stored securely on encrypted servers. Agent blueprints are generated on-demand and not permanently stored unless you explicitly save them.</p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-white mb-3">4. Cookies</h2>
            <p className="text-text-secondary leading-relaxed">We use essential storage for site functionality. We also use Google Analytics to understand which pages help, and the Meta Pixel to measure and show our own ads. In the EEA, the UK and Switzerland these set cookies only after you accept; elsewhere they are on by default and you can turn them off here at any time. A Global Privacy Control signal from your browser is treated as a refusal. We never send your email address to either service.</p>
            <CookieSettingsButton />
          </section>

          {/* Describes app/api/mcp, lib/oauth-store.js, lib/library.js and
              lib/track-install-server.js. Change this text when those change. */}
          <section id="connector">
            <h2 className="text-2xl font-bold text-white mb-3">5. AI Connector (MCP)</h2>
            <p className="text-text-secondary leading-relaxed">You can connect WorkflowStacks to an AI assistant such as Claude. We receive only what the assistant sends to one of our tools, such as search words or the name of a listing. We do not receive the rest of your conversation, and we do not ask for your name or email address.</p>
            <ul className="space-y-2 text-text-secondary mt-2">
              <li>• <strong className="text-white">Search words:</strong> Used to answer the search. The connector does not save them in our database. Our hosting provider may keep standard request logs for a limited time.</li>
              <li>• <strong className="text-white">Listings opened or saved:</strong> We record the listing, the action and the time so we can count use. The record is not linked to you, and we keep it without a fixed end date.</li>
              <li>• <strong className="text-white">Your saved library:</strong> If you sign in, we store the listings you save, with the date, under a random ID. The ID is kept in a cookie in your browser for up to one year. A saved listing stays until you remove it.</li>
              <li>• <strong className="text-white">Sign-in records:</strong> We store the app&apos;s name and return address, and scrambled (hashed) copies of the sign-in keys. Access keys stop working after one hour and renewal keys after 30 days without use. Records of expired keys may remain after they stop working.</li>
            </ul>
            <p className="text-text-secondary leading-relaxed mt-2">To delete saved listings, remove them in <Link href="/library" className="text-teal-300 underline underline-offset-2">My Library</Link> or ask your assistant to remove them. To stop access, disconnect WorkflowStacks in your AI app. For anything else, email rahul@workflowstacks.com.</p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-white mb-3">6. Third-Party Services</h2>
            <p className="text-text-secondary leading-relaxed">We integrate with GitHub's public API for skill discovery, and with Google Analytics and Meta for the measurement described above. When you use generated blueprints in third-party AI tools, those tools' privacy policies apply.</p>
          </section>

          <section>
<<<<<<< HEAD
            <h2 className="text-2xl font-bold text-white mb-3">7. Your Rights</h2>
            <p className="text-text-secondary leading-relaxed">You may request access to, correction of, or deletion of your personal data at any time by contacting rahul@workflowstacks.com.</p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-white mb-3">8. Contact</h2>
            <p className="text-text-secondary leading-relaxed">For privacy inquiries, contact rahul@workflowstacks.com.</p>
=======
            <h2 className="text-2xl font-bold text-white mb-3">6. Your Rights</h2>
            <p className="text-text-secondary leading-relaxed">You may request access to, correction of, or deletion of your personal data at any time by contacting rahul@workflowstacks.com.</p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-white mb-3">7. Contact</h2>
            <p className="text-text-secondary leading-relaxed">For privacy inquiries, contact rahul@workflowstacks.com.</p>
>>>>>>> preview/seo-growth
          </section>
        </div>
      </div>
    </div>
  )
}
