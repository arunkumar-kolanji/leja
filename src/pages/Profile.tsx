import { Lock, LogOut, Moon, RotateCcw, Sun, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Settings } from '../types';
import { LEVELS, LEVEL_INFO, levelIndex, type Level } from '../data/vocabulary';
import { Badge, Button, Card, DemoNotice, ErrorNote, Input, Modal, PageHeader, PasswordInput, Segmented, Select, Toggle } from '../components/ui';
import { errorMessage } from '../utils/errors';
import { useAuth, useUser } from '../context/AuthContext';
import { useProgress } from '../context/ProgressContext';
import { validatePassword } from '../utils/validation';
import { speak } from '../utils/speech';
import { useTheme } from '../hooks/useTheme';

export default function Profile() {
  const user = useUser();
  const { updateProfile, logout, changePassword: savePassword, deleteAccount } = useAuth();
  const { resetProgress } = useProgress();
  const [confirm, setConfirm] = useState<'reset' | 'delete' | null>(null);
  const navigate = useNavigate();
  const [theme, toggleTheme] = useTheme();
  const [name, setName] = useState(user.name);
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');
  const [pw, setPw] = useState({ current: '', next: '' });
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');

  async function save(patch: Parameters<typeof updateProfile>[0], msg = 'Saved') {
    setError('');
    try {
      await updateProfile(patch);
      setSaved(msg);
      setTimeout(() => setSaved(''), 1800);
    } catch (err) {
      setError(errorMessage(err));
    }
  }
  const setting = (s: Partial<Settings>) => save({ settings: s });

  async function changePassword(e: FormEvent) {
    e.preventDefault();
    setPwErr('');
    setPwMsg('');
    try {
      await savePassword(pw.current, pw.next);
      setPw({ current: '', next: '' });
      setPwMsg('Password updated.');
    } catch (err) {
      setPwErr(errorMessage(err));
    }
  }

  const s = user.settings;
  return (
    <div>
      <PageHeader jp="プロフィール" title="Profile & Settings" subtitle="Update your details, level and learning preferences." actions={saved && <span className="text-sm font-bold text-matcha">✓ {saved}</span>} />
      {error && (
        <div className="mb-4">
          <ErrorNote message={error} />
        </div>
      )}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="mb-4 text-lg font-extrabold">Profile</h2>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              save({ name }, 'Profile updated');
            }}
          >
            <Input label="Name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
            <Input label="Email" value={user.email} disabled hint={user.demo ? 'This is the shared demo account.' : 'Your email is used to log in.'} />
            <Button type="submit" disabled={!name.trim() || name === user.name}>
              Save profile
            </Button>
          </form>

          <h3 className="mt-8 mb-2 font-extrabold">Japanese level</h3>
          <Segmented
            value={user.level}
            onChange={(l: Level) => save({ level: l }, `Level set to ${l}`)}
            options={LEVELS.map((l) => ({
              value: l,
              disabled: levelIndex(l) > levelIndex(user.unlockedLevel),
              label: (
                <>
                  {levelIndex(l) > levelIndex(user.unlockedLevel) && <Lock className="size-3" />}
                  {l}
                </>
              ),
            }))}
          />
          <p className="mt-2 text-sm text-ink-2">
            Studying <b>{user.level}</b> ({LEVEL_INFO[user.level].name}). Highest unlocked: <b>{user.unlockedLevel}</b>. Pass a level test to unlock the next level.
          </p>

          <h3 className="mt-8 mb-2 font-extrabold">Change password</h3>
          <form onSubmit={changePassword} className="space-y-3">
            <PasswordInput label="Current password" id="pw-current" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
            <PasswordInput
              label="New password"
              id="pw-next"
              autoComplete="new-password"
              hint="At least 6 characters, with a letter and a number."
              error={pw.next ? validatePassword(pw.next) : ''}
              value={pw.next}
              onChange={(e) => setPw({ ...pw, next: e.target.value })}
            />
            {pwErr && <ErrorNote message={pwErr} />}
            {pwMsg && <p className="text-sm font-bold text-matcha">{pwMsg}</p>}
            <Button type="submit" variant="secondary" disabled={!pw.current || !!validatePassword(pw.next)}>
              Update password
            </Button>
          </form>
        </Card>

        <Card className="p-6">
          <h2 className="mb-2 text-lg font-extrabold">Learning preferences</h2>
          <div className="divide-y divide-line">
            <Toggle label="Show Romaji" description="Show Latin-letter readings" checked={s.showRomaji} onChange={(v) => setting({ showRomaji: v })} />
            <Toggle label="Show English meaning" checked={s.showEnglish} onChange={(v) => setting({ showEnglish: v })} />
            <Toggle label="Play Japanese pronunciation" checked={s.playAudio} onChange={(v) => setting({ playAudio: v })} />
            <Toggle label="Auto-play pronunciation" checked={s.autoPlay} onChange={(v) => setting({ autoPlay: v })} />
            <Toggle label="Romaji → kana typing" description="Convert romaji to kana as you type answers" checked={s.romajiInput} onChange={(v) => setting({ romajiInput: v })} />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Select label="Difficulty" value={s.difficulty} onChange={(v) => setting({ difficulty: v as Settings['difficulty'] })}>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </Select>
            <Select label="Words per lesson" value={String(s.wordsPerLesson)} onChange={(v) => setting({ wordsPerLesson: Number(v) })}>
              {[5, 8, 10, 12, 15, 20].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
            <Select label="Daily target" value={String(s.dailyTarget)} onChange={(v) => setting({ dailyTarget: Number(v) })}>
              {[50, 100, 150, 200, 300].map((n) => (
                <option key={n} value={n}>
                  {n} points
                </option>
              ))}
            </Select>
            <Select label="Speech speed" value={String(s.speechRate)} onChange={(v) => setting({ speechRate: Number(v) })}>
              <option value="0.6">Slow</option>
              <option value="0.85">Normal</option>
              <option value="1">Natural</option>
            </Select>
          </div>
          <Button variant="ghost" size="sm" className="mt-3" onClick={() => speak('こんにちは、よろしくおねがいします', s.speechRate)}>
            Test the voice
          </Button>

          <h3 className="mt-8 mb-2 font-extrabold">Appearance</h3>
          <Button variant="secondary" icon={theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />} onClick={toggleTheme}>
            Switch to {theme === 'dark' ? 'light' : 'dark'} theme
          </Button>

          <h3 className="mt-8 mb-2 font-extrabold">Session</h3>
          <Button
            variant="secondary"
            icon={<LogOut className="size-4" />}
            onClick={() => {
              logout();
              navigate('/');
            }}
          >
            Log out
          </Button>
        </Card>

        <Card className="p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-extrabold">Your data</h2>
            {user.demo && <Badge tone="kin">Demo account</Badge>}
          </div>
          <p className="mt-1 text-sm text-ink-2">
            Scores, lessons, tasks, tests, streaks and preferences are saved in this browser only. There is no server or database, so clearing site data
            also clears your progress.
          </p>
          <DemoNotice className="mt-4" />
          <div className="mt-5 flex flex-wrap gap-3">
            <Button variant="secondary" icon={<RotateCcw className="size-4" />} onClick={() => setConfirm('reset')}>
              Reset progress
            </Button>
            <Button variant="danger" icon={<Trash2 className="size-4" />} onClick={() => setConfirm('delete')}>
              Delete account
            </Button>
          </div>
        </Card>
      </div>

      <Modal open={confirm === 'reset'} onClose={() => setConfirm(null)} title="Reset all progress?">
        <p className="text-ink-2">
          This permanently clears your points, streak, completed lessons, tasks, test results and word history, and returns you to N5. Your account and
          preferences are kept. This cannot be undone.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirm(null)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            icon={<RotateCcw className="size-4" />}
            onClick={() => {
              resetProgress();
              setConfirm(null);
              setSaved('Progress reset');
              setTimeout(() => setSaved(''), 2500);
            }}
          >
            Reset progress
          </Button>
        </div>
      </Modal>

      <Modal open={confirm === 'delete'} onClose={() => setConfirm(null)} title="Delete this account?">
        <p className="text-ink-2">
          {user.demo
            ? 'The demo account will be wiped and recreated fresh, and you will be logged out. This cannot be undone.'
            : 'Your account and all of its progress will be removed from this browser, and you will be logged out. This cannot be undone.'}
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirm(null)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            icon={<Trash2 className="size-4" />}
            onClick={() => {
              deleteAccount();
              navigate('/');
            }}
          >
            Delete account
          </Button>
        </div>
      </Modal>
    </div>
  );
}
