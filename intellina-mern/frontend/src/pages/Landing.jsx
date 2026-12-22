import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Brain,
  CalendarCheck,
  Check,
  ClipboardCheck,
  FileSearch,
  Network,
  Radar,
  Sparkles,
  Sprout,
  Target,
} from 'lucide-react';

const journey = [
  {
    number: '01',
    icon: BookOpen,
    title: 'Understand your syllabus',
    description: 'Turn a long syllabus into a clear, organized map of topics and subtopics.',
  },
  {
    number: '02',
    icon: Target,
    title: 'Identify learning gaps',
    description: 'Use focused quizzes and performance insights to see what needs more practice.',
  },
  {
    number: '03',
    icon: Sparkles,
    title: 'Master your subjects',
    description: 'Follow a practical revision plan and ask grounded questions as you study.',
  },
];

const features = [
  {
    icon: Brain,
    title: 'AI Tutor',
    description: 'Ask questions and get answers grounded in your uploaded study materials, with source references.',
  },
  {
    icon: Network,
    title: 'Topic Mapping',
    description: 'See your syllabus organized into a structured map of units, topics, and subtopics.',
  },
  {
    icon: ClipboardCheck,
    title: 'Diagnostic Quizzes',
    description: 'Practice with questions based on your subjects and learning materials.',
  },
  {
    icon: FileSearch,
    title: 'Past Paper Analysis',
    description: 'Review previous questions and discover which syllabus topics appear most often.',
  },
  {
    icon: Radar,
    title: 'Learning Gap Reports',
    description: 'Understand which topics feel strong and which deserve another look.',
  },
  {
    icon: CalendarCheck,
    title: 'Revision Planning',
    description: 'Build a manageable study schedule shaped around your progress and priorities.',
  },
];

const steps = [
  ['Add your materials', 'Upload a syllabus, study notes, and past papers.'],
  ['Get a clearer picture', 'Explore your topic map, take a diagnostic quiz, and review your gaps.'],
  ['Keep making progress', 'Use cited tutor answers and a focused revision plan to guide your next session.'],
];

function Brand({ footer = false }) {
  return (
    <Link
      to="/"
      aria-label="Syllabloom home"
      className={`inline-flex items-center gap-2.5 rounded-lg font-semibold tracking-tight focus-visible:outline ${
        footer ? 'text-white' : 'text-slate-900'
      }`}
    >
      <span className="grid size-10 place-items-center rounded-xl bg-teal-600 text-white shadow-sm shadow-teal-900/15">
        <Sprout size={22} strokeWidth={2.2} aria-hidden />
      </span>
      <span className="text-xl">Syllabloom</span>
    </Link>
  );
}

function ProductPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[600px]">
      <div className="absolute -left-8 top-12 size-32 rounded-full bg-teal-200/50 blur-3xl" aria-hidden />
      <div className="absolute -right-4 bottom-8 size-36 rounded-full bg-cyan-200/50 blur-3xl" aria-hidden />
      <div
        className="relative overflow-hidden rounded-[1.75rem] border border-slate-200/80 bg-white p-3 shadow-2xl shadow-slate-900/10 sm:p-5"
        role="img"
        aria-label="Illustrative dashboard preview with sample topic mastery and a sample study recommendation"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-2 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-teal-50 text-teal-700"><Sprout size={19} aria-hidden /></span>
            <div>
              <p className="text-sm font-semibold text-slate-900">Your learning dashboard</p>
              <p className="text-xs text-slate-500">A glimpse of what’s possible</p>
            </div>
          </div>
          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
            Illustrative sample
          </span>
        </div>

        <div className="grid gap-3 py-4 sm:grid-cols-2">
          <div className="rounded-2xl bg-slate-50 p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500">Topic mastery</p>
              <span className="grid size-8 place-items-center rounded-lg bg-white text-teal-700 shadow-sm"><Target size={16} aria-hidden /></span>
            </div>
            <div className="mt-3 flex items-end gap-2">
              <p className="text-3xl font-semibold tracking-tight text-slate-900">76%</p>
              <p className="pb-1 text-xs text-slate-500">sample progress</p>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200">
              <div className="h-full w-[76%] rounded-full bg-teal-600" />
            </div>
            <p className="mt-2 text-xs text-slate-500">Illustrative data only</p>
          </div>

          <div className="rounded-2xl border border-teal-100 bg-gradient-to-br from-teal-50 to-white p-4">
            <div className="flex items-center gap-2 text-teal-800">
              <Sparkles size={16} aria-hidden />
              <p className="text-xs font-semibold">Sample recommendation</p>
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-900">Review electromagnetic induction</p>
            <p className="mt-1 text-xs leading-5 text-slate-600">A sample next step based on illustrative quiz results.</p>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-teal-800">
              View a study plan <ArrowUpRight size={14} aria-hidden />
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-100 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">Physics topic map</p>
              <p className="mt-0.5 text-xs text-slate-500">Illustrative topic mastery</p>
            </div>
            <span className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-500">Sample</span>
          </div>
          <div className="mt-4 space-y-3">
            {[
              ['Mechanics', 88, 'strong'],
              ['Waves and optics', 67, 'building'],
              ['Electromagnetism', 42, 'focus next'],
            ].map(([label, amount, status]) => (
              <div key={label} className="grid grid-cols-[minmax(0,1fr)_2.5rem_auto] items-center gap-3">
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{label}</span>
                    <span className="text-slate-500">{amount}%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-teal-600" style={{ width: `${amount}%` }} />
                  </div>
                </div>
                <span className="col-start-3 rounded-full bg-slate-50 px-2 py-1 text-[10px] font-medium text-slate-600">{status}</span>
              </div>
            ))}
          </div>
        </div>
        <p className="px-2 pt-3 text-center text-[11px] text-slate-500">
          All dashboard values shown are illustrative—not actual user analytics.
        </p>
      </div>
    </div>
  );
}

export default function Landing() {
  return (
    <main className="font-landing bg-[#F8FAFC] text-[#0F172A]">
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <Brand />
          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex" aria-label="Landing page">
            <a className="rounded-sm transition-colors hover:text-teal-800" href="#features">Features</a>
            <a className="rounded-sm transition-colors hover:text-teal-800" href="#how-it-works">How it works</a>
          </nav>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link to="/login" className="rounded-lg px-2 py-2 text-sm font-semibold text-slate-700 transition-colors hover:text-teal-800 focus-visible:outline sm:px-3">
              Sign in
            </Link>
            <Link to="/register" className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 sm:px-4">
              Get started <ArrowRight size={15} aria-hidden />
            </Link>
          </div>
        </div>
      </header>

      <section className="relative isolate overflow-hidden bg-gradient-to-br from-teal-50 via-white to-slate-50">
        <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden>
          <div className="absolute -right-40 -top-40 size-[30rem] rounded-full bg-teal-100/70 blur-3xl" />
          <div className="absolute -bottom-48 left-1/4 size-[28rem] rounded-full bg-cyan-100/50 blur-3xl" />
        </div>
        <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[0.92fr_1.08fr] lg:gap-12 lg:px-8 lg:py-24">
          <div className="max-w-2xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-teal-100 bg-white/80 px-3 py-1.5 text-xs font-semibold text-[#115E59] shadow-sm">
              <Sparkles size={14} aria-hidden /> A clearer way to prepare
            </div>
            <h1 className="font-landing text-balance text-4xl font-semibold leading-[1.08] tracking-[-0.045em] text-[#0F172A] sm:text-5xl lg:text-6xl">
              Turn your syllabus into your <span className="text-[#0D9488]">strength.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-[#64748B] sm:text-lg sm:leading-8">
              Make sense of your syllabus, find the topics that need attention, and build a study routine that moves you forward—with AI grounded in your own materials.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/register" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#0D9488] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-teal-900/15 transition duration-200 hover:-translate-y-0.5 hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
                Start learning <ArrowRight size={17} aria-hidden />
              </Link>
              <Link to="/login" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:border-teal-200 hover:bg-teal-50/60 hover:text-[#115E59] focus-visible:outline">
                I already have an account
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5"><Check size={14} className="text-teal-700" aria-hidden /> Your materials, your context</span>
              <span className="inline-flex items-center gap-1.5"><Check size={14} className="text-teal-700" aria-hidden /> A plan you can act on</span>
            </div>
          </div>
          <ProductPreview />
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8" aria-labelledby="journey-title">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0D9488]">Your learning journey</p>
          <h2 id="journey-title" className="font-landing mt-3 text-3xl font-semibold tracking-tight text-[#0F172A] sm:text-4xl">From knowing the syllabus to knowing your next step.</h2>
          <p className="mt-4 text-base leading-7 text-[#64748B]">A practical cycle that helps you study with more direction and less guesswork.</p>
        </div>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {journey.map(({ number, icon: Icon, title, description }) => (
            <article key={number} className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-lg hover:shadow-slate-900/5">
              <div className="flex items-center justify-between">
                <span className="grid size-11 place-items-center rounded-xl bg-teal-50 text-[#0D9488] transition-colors group-hover:bg-teal-100"><Icon size={21} aria-hidden /></span>
                <span className="text-sm font-semibold tracking-wider text-slate-300">{number}</span>
              </div>
              <h3 className="font-landing mt-5 text-lg font-semibold text-[#0F172A]">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-[#64748B]">{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="features" className="scroll-mt-24 border-y border-slate-200/70 bg-white py-16 sm:py-20" aria-labelledby="features-title">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0D9488]">Made for your whole study cycle</p>
              <h2 id="features-title" className="font-landing mt-3 text-3xl font-semibold tracking-tight text-[#0F172A] sm:text-4xl">Everything connects to what you’re learning.</h2>
            </div>
            <p className="max-w-md text-sm leading-6 text-[#64748B]">Bring your own syllabus and resources. Syllabloom helps turn them into focused practice, useful feedback, and a plan.</p>
          </div>
          <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ icon: Icon, title, description }) => (
              <article key={title} className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-5 transition duration-200 hover:-translate-y-1 hover:border-teal-200 hover:bg-white hover:shadow-lg hover:shadow-slate-900/5">
                <span className="grid size-10 place-items-center rounded-xl bg-white text-[#0D9488] shadow-sm ring-1 ring-slate-200/80"><Icon size={20} aria-hidden /></span>
                <h3 className="font-landing mt-4 text-base font-semibold text-[#0F172A]">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#64748B]">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-24 mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8" aria-labelledby="how-title">
        <div className="grid gap-12 lg:grid-cols-[0.82fr_1.18fr] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0D9488]">How it works</p>
            <h2 id="how-title" className="font-landing mt-3 text-3xl font-semibold tracking-tight text-[#0F172A] sm:text-4xl">A little structure can change how you study.</h2>
            <p className="mt-4 text-base leading-7 text-[#64748B]">Syllabloom connects the materials you already use with practice and planning, so each session has a clear purpose.</p>
            <Link to="/register" className="mt-6 inline-flex items-center gap-2 rounded-lg py-2 text-sm font-semibold text-[#0D9488] transition-colors hover:text-[#115E59] focus-visible:outline">
              Build your study plan <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
          <ol className="space-y-3">
            {steps.map(([title, description], index) => (
              <li key={title} className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-teal-50 text-sm font-bold text-[#115E59]">{index + 1}</span>
                <div>
                  <h3 className="font-landing font-semibold text-[#0F172A]">{title}</h3>
                  <p className="mt-1 text-sm leading-6 text-[#64748B]">{description}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 sm:pb-20 lg:px-8" aria-labelledby="cta-title">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-[#115E59] px-6 py-12 text-center text-white shadow-xl shadow-teal-950/10 sm:px-12 sm:py-16">
          <div className="pointer-events-none absolute -right-16 -top-28 size-72 rounded-full border-[40px] border-white/5" aria-hidden />
          <div className="pointer-events-none absolute -bottom-40 -left-16 size-80 rounded-full bg-teal-400/10 blur-2xl" aria-hidden />
          <div className="relative mx-auto max-w-2xl">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-white/10 text-teal-100"><Sprout size={24} aria-hidden /></span>
            <h2 id="cta-title" className="font-landing mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">Make your next study session count.</h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-teal-50/85 sm:text-base">Start with the syllabus you have. Build a clearer picture of what to learn next.</p>
            <Link to="/register" className="mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#115E59] shadow-sm transition duration-200 hover:-translate-y-0.5 hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
              Get started for free <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-7 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div>
            <Brand footer />
            <p className="mt-2 text-xs text-slate-500">AI-powered diagnostic study assistant.</p>
          </div>
          <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-600" aria-label="Footer">
            <a className="rounded-sm hover:text-teal-800 focus-visible:outline" href="#features">Features</a>
            <a className="rounded-sm hover:text-teal-800 focus-visible:outline" href="#how-it-works">How it works</a>
            <Link className="rounded-sm hover:text-teal-800 focus-visible:outline" to="/login">Sign in</Link>
            <Link className="rounded-sm hover:text-teal-800 focus-visible:outline" to="/register">Get started</Link>
          </nav>
          <p className="text-xs text-slate-500">© {new Date().getFullYear()} Syllabloom</p>
        </div>
      </footer>
    </main>
  );
}
