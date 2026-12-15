import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, BookOpen, ClipboardCheck, Flame, ListChecks, Mic, PenTool, Spline, Trophy, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ThemeButton } from '../layouts/AppLayout';
import { Button, Card, Logo } from '../components/ui';
import { speak } from '../utils/speech';

const DEMO = [
  { ja: 'ありがとう', romaji: 'arigatou', en: 'Thank you' },
  { ja: 'みず', romaji: 'mizu', en: 'Water' },
  { ja: 'さくら', romaji: 'sakura', en: 'Cherry blossom' },
  { ja: 'こんにちは', romaji: 'konnichiwa', en: 'Hello' },
  { ja: 'ねこ', romaji: 'neko', en: 'Cat' },
];

const FEATURES = [
  { icon: Mic, title: 'Speak Japanese', jp: '話す', text: 'Hear native-style pronunciation and practise speaking with real speech recognition.' },
  { icon: PenTool, title: 'Write Japanese', jp: '書く', text: 'Write hiragana, katakana and kanji with your finger, mouse or stylus — recognised instantly.' },
  { icon: BookOpen, title: 'Learn Japanese', jp: '学ぶ', text: 'Bite-sized vocabulary lessons across 15 categories, with optional romaji.' },
  { icon: Spline, title: 'Spell Japanese', jp: '綴る', text: 'Six spelling games, from multiple choice to missing-character challenges.' },
  { icon: ListChecks, title: 'Daily Tasks', jp: '課題', text: 'Clear goals every day, a daily target score and a streak to keep you going.' },
  { icon: ClipboardCheck, title: 'Tests', jp: '試験', text: 'Timed JLPT-style tests that unlock the next level as you progress.' },
];

export default function Welcome() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % DEMO.length), 3200);
    return () => clearInterval(t);
  }, []);
  const word = DEMO[i];

  return (
    <div className="min-h-dvh overflow-x-hidden bg-paper">
      <header className="mx-auto flex h-18 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <div className="flex items-center gap-2">
          <ThemeButton />
          <Link to="/login" className="hidden rounded-xl px-4 py-2 text-sm font-bold text-ink-2 hover:text-ink sm:block">
            Log in
          </Link>
          <Link to="/register">
            <Button size="sm">Sign up free</Button>
          </Link>
        </div>
      </header>

      <section className="relative">
        <div className="bg-seigaiha pointer-events-none absolute inset-x-0 bottom-0 h-56 opacity-80 [mask-image:linear-gradient(to_top,black,transparent)]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pt-10 pb-24 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pt-16">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <p className="jp mb-4 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-sm font-bold text-shu">
              <span className="size-2 rounded-full bg-shu" /> 日本語をやさしく
            </p>
            <h1 className="text-5xl leading-[1.05] font-extrabold tracking-tight sm:text-6xl">
              Learn Japanese
              <br />
              <span className="relative text-shu">
                the Easy Way.
                <svg className="absolute -bottom-2 left-0 w-full" viewBox="0 0 300 12" preserveAspectRatio="none" aria-hidden>
                  <path d="M2 9C60 3 140 2 298 7" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.35" />
                </svg>
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-ink-2">
              LeJa helps complete beginners speak, write, read and spell Japanese through short interactive lessons, handwriting practice,
              pronunciation exercises, daily tasks and tests — all tracked in one place.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register">
                <Button size="lg" icon={<ArrowRight className="size-5" />} className="flex-row-reverse">
                  Start learning free
                </Button>
              </Link>
              <Link to="/login">
                <Button size="lg" variant="secondary">
                  I have an account
                </Button>
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-ink-2">
              <span className="flex items-center gap-1.5"><Trophy className="size-4 text-kin" /> JLPT N5 → N1</span>
              <span className="flex items-center gap-1.5"><Flame className="size-4 text-shu" /> Daily streaks</span>
              <span className="flex items-center gap-1.5"><PenTool className="size-4 text-ai" /> Handwriting recognition</span>
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6, delay: 0.15 }} className="relative mx-auto w-full max-w-md">
            <div className="absolute -top-10 -right-6 size-40 rounded-full bg-shu/15 blur-2xl" />
            <div className="absolute -bottom-8 -left-8 size-44 rounded-full bg-ai/15 blur-2xl" />
            <Card className="relative overflow-hidden p-8 text-center">
              <div className="absolute top-5 left-5 font-mincho text-6xl font-extrabold text-shu/10 select-none">学</div>
              <p className="text-xs font-bold tracking-[0.2em] text-muted uppercase">Today's word</p>
              <div className="relative mt-6 h-40">
                <AnimatePresence mode="wait">
                  <motion.div key={word.ja} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.35 }}>
                    <p className="jp text-6xl font-bold">{word.ja}</p>
                    <p className="mt-4 text-lg font-semibold text-ai capitalize">{word.romaji}</p>
                    <p className="mt-1 text-ink-2">{word.en}</p>
                  </motion.div>
                </AnimatePresence>
              </div>
              <button
                onClick={() => speak(word.ja)}
                className="mx-auto mt-4 flex items-center gap-2 rounded-full bg-shu-soft px-4 py-2 text-sm font-bold text-shu hover:brightness-95"
              >
                <Volume2 className="size-4" /> Listen
              </button>
              <div className="mt-6 flex justify-center gap-1.5">
                {DEMO.map((d, j) => (
                  <span key={d.ja} className={`h-1.5 rounded-full transition-all ${j === i ? 'w-6 bg-shu' : 'w-1.5 bg-line'}`} />
                ))}
              </div>
            </Card>
          </motion.div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="mb-10 max-w-2xl">
          <p className="jp text-sm font-bold tracking-[0.2em] text-shu">六つの学び方</p>
          <h2 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">Six ways to learn, one progress.</h2>
          <p className="mt-2 text-ink-2">Every section shares the same scores, streak and level — so everything you do moves you forward.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, idx) => (
            <motion.div key={f.title} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: idx * 0.05 }}>
              <Card className="h-full p-6 transition hover:-translate-y-0.5">
                <div className="flex items-center justify-between">
                  <span className="grid size-11 place-items-center rounded-xl bg-shu-soft text-shu">
                    <f.icon className="size-5" />
                  </span>
                  <span className="jp font-mincho text-2xl font-bold text-ink/15">{f.jp}</span>
                </div>
                <h3 className="mt-4 text-lg font-extrabold">{f.title}</h3>
                <p className="mt-1.5 text-[15px] text-ink-2">{f.text}</p>
              </Card>
            </motion.div>
          ))}
        </div>
      </section>

      <section className="border-y border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-16 sm:px-6 md:grid-cols-3">
          {[
            ['一', 'Create your account', 'Tell us your level and whether you like learning with romaji.'],
            ['二', 'Follow your daily plan', 'Your dashboard recommends a lesson and five daily tasks.'],
            ['三', 'Level up with tests', 'Pass level tests to unlock N4, N3 and beyond.'],
          ].map(([n, t, d]) => (
            <div key={n} className="flex gap-4">
              <span className="jp grid size-12 shrink-0 place-items-center rounded-full border-2 border-shu font-mincho text-xl font-bold text-shu">{n}</span>
              <div>
                <h3 className="text-lg font-extrabold">{t}</h3>
                <p className="mt-1 text-ink-2">{d}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20 text-center sm:px-6">
        <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Ready for your first word?</h2>
        <p className="mt-2 text-ink-2">It takes less than a minute to start.</p>
        <Link to="/register" className="mt-8 inline-block">
          <Button size="lg">Create free account</Button>
        </Link>
      </section>

      <footer className="border-t border-line py-8 text-center text-sm text-muted">
        <span className="jp">LeJa</span> — Learn Japanese the Easy Way.
      </footer>
    </div>
  );
}
