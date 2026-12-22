import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Building2, FileText, ShieldCheck } from 'lucide-react'
import { cls } from './lib/format'
import { ThemeToggle, useTheme } from './components/ui'

const LAST_UPDATED = 'December 22, 2026'
const CURRENT_YEAR = new Date().getFullYear()

const CONTACT_EMAILS = {
  legal: 'legal@collab.app',
  privacy: 'privacy@collab.app',
}

const TERMS_SECTIONS = [
  {
    id: 'acceptance',
    title: 'Acceptance of These Terms',
    paragraphs: [
      'These Terms & Conditions ("Terms") govern your access to and use of the Collab workspace platform, including its websites, applications, and related services (together, the "Service").',
      'By creating an account, accepting these Terms during registration, or using the Service, you agree to be bound by these Terms. If you are using the Service on behalf of an organization, you represent that you have authority to accept these Terms for that organization.',
      'If you do not agree to these Terms, you must not access or use the Service.',
    ],
  },
  {
    id: 'the-service',
    title: 'The Service',
    paragraphs: [
      'Collab provides tools for project and task management, documents and knowledge sharing, team communication, people operations, scheduling, attendance, analytics, and related workspace features.',
      'We may improve, update, or modify features from time to time. Some features may depend on your subscription plan, your organization’s configuration, or the permissions assigned to your role.',
    ],
  },
  {
    id: 'eligibility',
    title: 'Eligibility',
    paragraphs: [
      'You must be at least the age of legal majority in your jurisdiction to use the Service. By using the Service, you confirm that you meet this requirement and that you will comply with all applicable laws.',
      'If you use the Service as an employee, contractor, or other member of an organization workspace, your access is also subject to the policies and administrator controls of that organization.',
    ],
  },
  {
    id: 'accounts',
    title: 'Accounts and Security',
    paragraphs: [
      'You are responsible for maintaining the confidentiality of your login credentials and for all activity that occurs under your account. Do not share your password or allow unauthorized access to your account.',
      'You agree to provide accurate account information and to keep it up to date. You must notify your workspace administrator or us promptly if you believe your account has been compromised.',
      'We may apply security controls such as temporary passwords, password strength requirements, session expiration, and mandatory password changes to protect accounts and workspace data.',
    ],
  },
  {
    id: 'organizations',
    title: 'Organizations, Roles, and Authorized Users',
    paragraphs: [
      'Workspaces are created and managed by organizations. Organization owners and administrators control membership, roles, permissions, and access to workspace content.',
      'If you are an organization owner or administrator, you are responsible for the acts and omissions of the users you invite and for ensuring that your organization has the right to submit its content to the Service.',
      'Client portal access is limited to projects and materials that an organization explicitly shares with a client account. Access may be changed or revoked by the organization.',
    ],
  },
  {
    id: 'acceptable-use',
    title: 'Acceptable Use',
    paragraphs: ['You agree not to misuse the Service. In particular, you must not:'],
    items: [
      'Use the Service in violation of any applicable law, regulation, or third-party right.',
      'Upload or share content that is unlawful, harmful, abusive, defamatory, infringing, or malicious.',
      'Attempt to gain unauthorized access to another user’s account, workspace, or data.',
      'Probe, scan, disrupt, overload, or interfere with the Service or its infrastructure.',
      'Upload viruses, malware, or other harmful code, or attempt to circumvent security or usage limits.',
      'Use automated means to scrape or extract data from the Service except as expressly permitted in writing.',
      'Impersonate another person or misrepresent your affiliation with an organization.',
    ],
  },
  {
    id: 'customer-content',
    title: 'Customer Content and Intellectual Property',
    paragraphs: [
      'You and your organization retain ownership of the content you submit to the Service, including projects, tasks, documents, messages, employee records, and other materials ("Customer Content").',
      'You grant us a limited, non-exclusive license to host, store, process, transmit, and display Customer Content solely to provide and secure the Service and as otherwise described in our Privacy Policy.',
      'You represent that you have the necessary rights and permissions to submit Customer Content and that our processing of it as described in these Terms will not violate any law or third-party right.',
      'The Service itself, including its software, design, trademarks, and underlying technology, is owned by Collab or its licensors and is protected by intellectual property laws. We reserve all rights not expressly granted to you.',
    ],
  },
  {
    id: 'third-party',
    title: 'Third-Party Services and Integrations',
    paragraphs: [
      'The Service may allow you to connect or interact with third-party websites, applications, or services. We do not control third-party services and are not responsible for their content, policies, or practices.',
      'Your use of a third-party service is governed by that provider’s terms and privacy policy. You are responsible for reviewing them before enabling an integration.',
    ],
  },
  {
    id: 'billing',
    title: 'Subscriptions, Plans, and Billing',
    paragraphs: [
      'Certain features may be offered under a free, trial, or paid subscription plan. Plan limits, features, and pricing are described in the Service or in an applicable order.',
      'Paid subscriptions may renew automatically for the period selected unless cancelled before the renewal date. You are responsible for applicable taxes and for keeping your billing information accurate.',
      'We may change plan features, limits, or pricing with reasonable advance notice. If you do not agree to a change, you may cancel your subscription before it takes effect.',
    ],
  },
  {
    id: 'confidentiality',
    title: 'Confidentiality',
    paragraphs: [
      'Each party may receive information that the other party treats as confidential. The receiving party will use such information only to perform its obligations or exercise its rights under these Terms and will protect it with reasonable care.',
      'This obligation does not apply to information that is publicly available through no fault of the receiving party, was already lawfully known to it, or is required to be disclosed by law.',
    ],
  },
  {
    id: 'availability',
    title: 'Availability, Changes, and Maintenance',
    paragraphs: [
      'We work to keep the Service available and secure, but we do not guarantee uninterrupted or error-free operation. The Service may be unavailable during scheduled maintenance, emergency repairs, or events beyond our reasonable control.',
      'We may modify, suspend, or discontinue all or part of the Service. Where practical, we will provide reasonable notice of material changes that adversely affect your use of the Service.',
    ],
  },
  {
    id: 'termination',
    title: 'Suspension and Termination',
    paragraphs: [
      'You may stop using the Service at any time. An organization owner or administrator may remove users or close a workspace in accordance with its internal policies.',
      'We may suspend or terminate access to the Service if you materially breach these Terms, create a security or legal risk, or if required by law. Where appropriate, we will give notice and an opportunity to resolve the issue.',
      'Upon termination, your right to access the Service ends. Sections that by their nature should survive termination, including intellectual property, disclaimers, and liability provisions, will continue to apply.',
    ],
  },
  {
    id: 'disclaimers',
    title: 'Disclaimers',
    paragraphs: [
      'The Service is provided on an "as available" and "as is" basis to the maximum extent permitted by law. We disclaim all warranties, whether express, implied, or statutory, including implied warranties of merchantability, fitness for a particular purpose, title, and non-infringement.',
      'We do not warrant that the Service will meet every requirement, that content will be error-free, or that data will never be lost. You are responsible for maintaining appropriate backups of critical information.',
    ],
  },
  {
    id: 'liability',
    title: 'Limitation of Liability',
    paragraphs: [
      'To the maximum extent permitted by law, Collab and its affiliates, officers, employees, and agents will not be liable for any indirect, incidental, special, consequential, or punitive damages, or for loss of profits, revenue, data, or goodwill, arising from or related to your use of the Service.',
      'To the maximum extent permitted by law, our total aggregate liability for claims relating to the Service will not exceed the greater of the amount you paid for the Service in the twelve months preceding the claim or the minimum amount required by applicable law.',
      'Nothing in these Terms limits liability that cannot be limited or excluded under applicable law.',
    ],
  },
  {
    id: 'indemnification',
    title: 'Indemnification',
    paragraphs: [
      'You agree to defend, indemnify, and hold harmless Collab and its affiliates from claims, damages, liabilities, and expenses arising out of your Customer Content, your misuse of the Service, or your violation of these Terms or applicable law, to the extent permitted by law.',
    ],
  },
  {
    id: 'governing-law',
    title: 'Governing Law and Disputes',
    paragraphs: [
      'These Terms are governed by the laws applicable in the jurisdiction where the operator of Collab is established, without regard to conflict-of-law principles.',
      'Before starting formal proceedings, the parties will attempt in good faith to resolve any dispute through informal negotiation. Any dispute that cannot be resolved informally will be brought before the competent courts of that jurisdiction, unless mandatory law provides otherwise.',
    ],
  },
  {
    id: 'changes',
    title: 'Changes to These Terms',
    paragraphs: [
      'We may update these Terms from time to time. When we make material changes, we will update the "Last updated" date and provide notice through the Service or by other reasonable means.',
      'Your continued use of the Service after updated Terms take effect means you accept the revised Terms. If you do not agree, you must stop using the Service.',
    ],
  },
  {
    id: 'contact',
    title: 'Contact Us',
    paragraphs: [
      'If you have questions about these Terms or need to send a legal notice, please contact us at:',
    ],
    contact: 'legal',
  },
]

const PRIVACY_SECTIONS = [
  {
    id: 'overview',
    title: 'Overview',
    paragraphs: [
      'This Privacy Policy explains how Collab collects, uses, shares, and protects personal information when you use our workspace platform and related services (the "Service").',
      'Where an organization uses Collab, that organization is typically the controller of the workspace data it manages, and Collab processes that data on its behalf. This policy also describes how we handle information for our own account, security, and service operations.',
    ],
  },
  {
    id: 'information-we-collect',
    title: 'Information We Collect',
    paragraphs: ['We collect information in the following categories:'],
    items: [
      { label: 'Account information:', text: 'your name, email address, password (stored in hashed form), role, organization membership, and account preferences.' },
      { label: 'Workspace content:', text: 'information you or your organization submit, such as projects, tasks, documents, messages, comments, employee records, schedules, attendance, and uploaded files.' },
      { label: 'Usage information:', text: 'features used, actions taken, timestamps, and log data that help us operate, secure, and improve the Service.' },
      { label: 'Device and technical information:', text: 'IP address, browser type, operating system, device information, and similar technical data collected by our servers and security systems.' },
      { label: 'Communications:', text: 'messages you send to support, feedback, and records of your communications with us.' },
    ],
  },
  {
    id: 'how-we-use-information',
    title: 'How We Use Information',
    paragraphs: ['We use personal information to:'],
    items: [
      'Provide, operate, maintain, and secure the Service.',
      'Authenticate users, manage sessions, and enforce organization roles and permissions.',
      'Display workspace content to the appropriate members and clients.',
      'Process subscriptions, billing, and plan usage limits where applicable.',
      'Send service messages such as password resets, security alerts, and important notices.',
      'Monitor and improve performance, reliability, and user experience.',
      'Detect, investigate, and prevent fraud, abuse, and security incidents.',
      'Comply with legal obligations and enforce our Terms & Conditions.',
    ],
  },
  {
    id: 'legal-bases',
    title: 'Legal Bases for Processing',
    paragraphs: [
      'Where applicable law requires a legal basis, we process personal information because it is necessary to perform a contract with you or your organization, to comply with legal obligations, to protect vital interests or the security of the Service, or based on our legitimate interests in operating and improving the Service.',
      'Where we rely on consent, you may withdraw it at any time without affecting processing that occurred before withdrawal.',
    ],
  },
  {
    id: 'cookies',
    title: 'Cookies and Local Storage',
    paragraphs: [
      'The Service uses cookies and browser storage to keep you signed in and remember preferences. For example, refresh authentication may be stored in an HttpOnly cookie, access tokens are held in memory by the application, and your theme preference may be stored in browser local storage.',
      'You can control cookies through your browser settings. Blocking essential cookies may prevent you from signing in or using some features. We do not use advertising cookies to track you across unrelated websites.',
    ],
  },
  {
    id: 'sharing',
    title: 'How We Share Information',
    paragraphs: ['We do not sell personal information. We may share information in the following circumstances:'],
    items: [
      { label: 'Within your organization:', text: 'workspace members, managers, and administrators can access information according to their roles and permissions.' },
      { label: 'With clients you share with:', text: 'when your organization explicitly shares a project or document with a client account, that client can access only the content that was shared.' },
      { label: 'Service providers:', text: 'trusted providers that help us host, operate, secure, and support the Service, bound by appropriate confidentiality and data protection obligations.' },
      { label: 'Legal and safety:', text: 'when required by law, valid legal process, or when necessary to protect the rights, safety, and security of our users, the public, or Collab.' },
      { label: 'Business transactions:', text: 'in connection with a merger, acquisition, financing, or sale of assets, subject to appropriate confidentiality protections.' },
    ],
  },
  {
    id: 'retention',
    title: 'Data Retention',
    paragraphs: [
      'We retain personal information for as long as needed to provide the Service, satisfy contractual and legal obligations, resolve disputes, and enforce our agreements.',
      'When an organization closes its workspace or requests deletion, we delete or anonymize workspace data in accordance with our procedures and applicable law, unless retention is required by law or for legitimate security purposes.',
      'Deleted items may remain in backups for a limited period before being overwritten or removed.',
    ],
  },
  {
    id: 'security',
    title: 'Data Security',
    paragraphs: [
      'We use reasonable technical and organizational measures designed to protect personal information against unauthorized access, loss, misuse, or alteration. These measures include hashed passwords, scoped authentication tokens, organization-level access controls, and permission checks on workspace resources.',
      'No method of transmission or storage is completely secure. You are responsible for protecting your credentials and for promptly notifying your administrator or us if you suspect unauthorized access.',
    ],
  },
  {
    id: 'your-rights',
    title: 'Your Rights and Choices',
    paragraphs: [
      'Depending on your location and applicable law, you may have the right to access, correct, update, or delete your personal information; to object to or restrict certain processing; to request data portability; and to withdraw consent where processing is based on consent.',
      'You can usually update your profile information directly in the Service. To exercise other rights, contact your workspace administrator or us using the details below. We may need to verify your identity before responding.',
      'You also have the right to lodge a complaint with your local data protection authority where applicable.',
    ],
  },
  {
    id: 'transfers',
    title: 'International Data Transfers',
    paragraphs: [
      'Your information may be processed and stored in countries other than your own, including where our service providers operate. Where we transfer personal information across borders, we use appropriate safeguards required by applicable law.',
    ],
  },
  {
    id: 'children',
    title: 'Children’s Privacy',
    paragraphs: [
      'The Service is intended for organizations and professional use and is not directed to children. We do not knowingly collect personal information from children below the age required by applicable law. If you believe a child has provided us with personal information, please contact us.',
    ],
  },
  {
    id: 'third-party-links',
    title: 'Third-Party Links and Services',
    paragraphs: [
      'The Service may contain links to third-party websites or integrations. We are not responsible for the privacy practices of those third parties, and we encourage you to review their privacy policies before providing them with personal information.',
    ],
  },
  {
    id: 'changes',
    title: 'Changes to This Privacy Policy',
    paragraphs: [
      'We may update this Privacy Policy from time to time. When we make material changes, we will revise the "Last updated" date and provide additional notice where appropriate.',
      'We encourage you to review this page periodically to stay informed about how we protect your information.',
    ],
  },
  {
    id: 'contact',
    title: 'Contact Us',
    paragraphs: [
      'If you have questions, requests, or concerns about this Privacy Policy or our handling of personal information, please contact us at:',
    ],
    contact: 'privacy',
  },
]

const PAGES = {
  terms: {
    title: 'Terms & Conditions',
    eyebrow: 'Legal · Terms of service',
    description:
      'The rules that govern access to and use of Collab workspaces, projects, documents, people operations, and communication features.',
    icon: FileText,
    sections: TERMS_SECTIONS,
    other: {
      path: '/privacy',
      label: 'Privacy Policy',
      description: 'Learn what information we collect, how we use it, and the choices you have.',
      prompt: 'Related policy',
    },
  },
  privacy: {
    title: 'Privacy Policy',
    eyebrow: 'Legal · Privacy',
    description:
      'How Collab collects, uses, shares, and protects personal information when you and your team use the Service.',
    icon: ShieldCheck,
    sections: PRIVACY_SECTIONS,
    other: {
      path: '/terms',
      label: 'Terms & Conditions',
      description: 'Review the terms that govern access to and use of the Service.',
      prompt: 'Related terms',
    },
  },
}

function BrandLogo() {
  return (
    <Link to="/login" className="inline-flex items-center gap-2.5" aria-label="Collab home">
      <span className="grid size-9 place-items-center rounded-lg bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300">
        <Building2 size={19} aria-hidden="true" />
      </span>
      <span className="text-lg font-bold tracking-tight text-heading">
        Collab<span className="text-indigo-400">.</span>
      </span>
    </Link>
  )
}

function TableOfContents({ sections, onNavigate }) {
  return (
    <ol className="mt-3 space-y-1">
      {sections.map((section, index) => (
        <li key={section.id}>
          <a
            href={`#${section.id}`}
            onClick={onNavigate}
            className="flex gap-2 rounded-md px-2 py-1.5 text-[13px] leading-5 text-muted transition hover:bg-surface-2 hover:text-heading"
          >
            <span className="tabular-nums text-border-strong">{String(index + 1).padStart(2, '0')}</span>
            <span>{section.title}</span>
          </a>
        </li>
      ))}
    </ol>
  )
}

export default function Legal({ kind = 'terms' }) {
  const page = PAGES[kind] || PAGES.terms
  const { hash } = useLocation()
  const { theme, toggle: toggleTheme } = useTheme()
  const Icon = page.icon

  useEffect(() => {
    document.title = `${page.title} — Collab`
    return () => {
      document.title = 'Collab — Workspace platform'
    }
  }, [page.title])

  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0 })
      return
    }
    const target = document.getElementById(hash.slice(1))
    if (target) target.scrollIntoView()
  }, [hash, kind])

  const closeMobileToc = (event) => {
    const details = event.currentTarget.closest('details')
    if (details) details.open = false
  }

  return (
    <div className="min-h-dvh bg-app-bg">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <BrandLogo />
          <nav className="flex items-center gap-1 sm:gap-2" aria-label="Legal pages">
            <Link
              to="/terms"
              aria-current={kind === 'terms' ? 'page' : undefined}
              className={cls(
                'rounded-lg px-3 py-2 text-sm font-medium transition',
                kind === 'terms'
                  ? 'bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300'
                  : 'text-muted hover:bg-surface-2 hover:text-heading',
              )}
            >
              Terms
            </Link>
            <Link
              to="/privacy"
              aria-current={kind === 'privacy' ? 'page' : undefined}
              className={cls(
                'rounded-lg px-3 py-2 text-sm font-medium transition',
                kind === 'privacy'
                  ? 'bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300'
                  : 'text-muted hover:bg-surface-2 hover:text-heading',
              )}
            >
              Privacy
            </Link>
            <span className="mx-1 hidden h-6 w-px bg-border sm:block" aria-hidden="true" />
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
            <Link to="/login" className="btn btn-secondary btn-sm ml-1 hidden sm:inline-flex">
              Sign in
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-8 sm:px-6 sm:pt-10 lg:px-8">
        <section className="surface relative overflow-hidden p-6 sm:p-8 lg:p-10">
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.04] dark:opacity-[0.07]"
            style={{
              backgroundImage:
                'linear-gradient(to right, #4f46e5 1px, transparent 1px), linear-gradient(to bottom, #4f46e5 1px, transparent 1px)',
              backgroundSize: '36px 36px',
            }}
            aria-hidden="true"
          />
          <div className="pointer-events-none absolute -right-24 -top-28 size-72 rounded-full bg-indigo-500/10 blur-3xl" aria-hidden="true" />
          <div className="relative max-w-3xl">
            <span className="badge badge-indigo">
              <Icon size={13} aria-hidden="true" /> {page.eyebrow}
            </span>
            <h1 className="page-title mt-4 sm:text-[38px]">{page.title}</h1>
            <p className="mt-3 text-[15px] leading-7 text-muted">{page.description}</p>
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
              <span>Last updated: {LAST_UPDATED}</span>
              <span className="hidden h-3 w-px bg-border sm:block" aria-hidden="true" />
              <span>Applies to all Collab workspaces and portals</span>
            </div>
          </div>
        </section>

        <div className="mt-6 grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-8">
          <aside className="min-w-0">
            <div className="lg:sticky lg:top-24">
              <details className="surface p-4 lg:hidden">
                <summary className="text-sm font-semibold text-heading">On this page</summary>
                <TableOfContents sections={page.sections} onNavigate={closeMobileToc} />
              </details>

              <nav className="surface hidden p-4 lg:block" aria-label="Table of contents">
                <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">On this page</div>
                <TableOfContents sections={page.sections} />
              </nav>

              <div className="surface mt-4 hidden p-4 lg:block">
                <div className="flex items-center gap-2 text-sm font-semibold text-heading">
                  <ShieldCheck size={16} className="text-primary" aria-hidden="true" /> {page.other.prompt}
                </div>
                <p className="mt-1.5 text-xs leading-5 text-muted">{page.other.description}</p>
                <Link to={page.other.path} className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-primary transition hover:text-primary-hover hover:underline">
                  Read {page.other.label} <ArrowRight size={13} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </aside>

          <article className="surface min-w-0 p-5 sm:p-8 lg:p-10">
            <div className="space-y-8">
              {page.sections.map((section, index) => (
                <section
                  key={section.id}
                  id={section.id}
                  aria-labelledby={`${section.id}-heading`}
                  className="scroll-mt-24 border-t border-border pt-8 first:border-t-0 first:pt-0"
                >
                  <div className="flex items-baseline gap-3">
                    <span className="text-xs font-semibold tabular-nums text-primary">{String(index + 1).padStart(2, '0')}</span>
                    <h2 id={`${section.id}-heading`} className="text-lg font-semibold tracking-tight text-heading sm:text-xl">
                      {section.title}
                    </h2>
                  </div>
                  {section.paragraphs?.map((paragraph) => (
                    <p key={paragraph} className="mt-3 text-[15px] leading-7 text-body">
                      {paragraph}
                    </p>
                  ))}
                  {section.items?.length ? (
                    <ul className="mt-3 space-y-2.5">
                      {section.items.map((entry) => {
                        const item = typeof entry === 'string' ? { text: entry } : entry
                        return (
                          <li key={item.text} className="flex gap-3 text-[15px] leading-7 text-body">
                            <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-indigo-400" aria-hidden="true" />
                            <span>
                              {item.label ? <strong className="font-semibold text-heading">{item.label}</strong> : null}
                              {item.label ? ' ' : null}
                              {item.text}
                            </span>
                          </li>
                        )
                      })}
                    </ul>
                  ) : null}
                  {section.contact ? (
                    <p className="mt-3 text-[15px] leading-7 text-body">
                      <a
                        href={`mailto:${CONTACT_EMAILS[section.contact]}`}
                        className="font-semibold text-primary transition hover:text-primary-hover hover:underline"
                      >
                        {CONTACT_EMAILS[section.contact]}
                      </a>
                    </p>
                  ) : null}
                </section>
              ))}
            </div>

            <div className="mt-10 flex flex-col gap-3 rounded-xl border border-border bg-surface-2/60 p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted">
                {kind === 'terms' ? 'Want to know how we handle your data?' : 'Looking for the rules for using the Service?'}
              </p>
              <Link to={page.other.path} className="btn btn-secondary btn-sm self-start sm:self-auto">
                {page.other.label} <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </article>
        </div>

        <div className="mt-8 grid gap-3 sm:hidden">
          <Link to="/login" className="btn btn-primary w-full">
            <ArrowLeft size={16} aria-hidden="true" /> Back to sign in
          </Link>
        </div>

        <footer className="mt-10 border-t border-border pt-6">
          <div className="flex flex-col items-center justify-between gap-3 text-xs text-muted sm:flex-row">
            <span>© {CURRENT_YEAR} Collab. All rights reserved.</span>
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
              <Link to="/terms" className="transition hover:text-primary">
                Terms & Conditions
              </Link>
              <Link to="/privacy" className="transition hover:text-primary">
                Privacy Policy
              </Link>
              <Link to="/login" className="transition hover:text-primary">
                Back to sign in
              </Link>
            </div>
          </div>
        </footer>
      </main>
    </div>
  )
}
