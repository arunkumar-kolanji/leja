import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorMessage } from './api';
import { useAuth } from './auth';
import type { Activity, AnswerResult, Difficulty, HandwritingResult, Mode, PublicQuestion, TaskRunSummary } from '../../shared/types';
import type { CategoryId } from '../../shared/vocab';

export interface PracticeParams {
  mode: Mode | 'mixed';
  difficulty: Difficulty;
  categories: CategoryId[];
  taskRunId: string | null;
}

/** Drives a practice session: fetches server-issued questions, submits answers, tracks score and task progress. */
export function usePractice<R extends AnswerResult | HandwritingResult = AnswerResult>(activity: Activity, params: PracticeParams, enabled = true) {
  const { setTotals } = useAuth();
  const [question, setQuestion] = useState<PublicQuestion | null>(null);
  const [result, setResult] = useState<R | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [stats, setStats] = useState({ score: 0, correct: 0, incorrect: 0 });
  const [run, setRun] = useState<TaskRunSummary | null>(null);
  const [finished, setFinished] = useState<TaskRunSummary | null>(null);
  const key = JSON.stringify(params);
  const keyRef = useRef(key);
  keyRef.current = key;

  const loadRun = useCallback(async () => {
    if (!params.taskRunId) return null;
    const r = await api<TaskRunSummary>(`/tasks/runs/${params.taskRunId}`);
    setRun(r);
    if (r.finished) setFinished(r);
    return r;
  }, [params.taskRunId]);

  const next = useCallback(async () => {
    setError('');
    setResult(null);
    if (params.taskRunId) {
      const r = await loadRun().catch(() => null);
      if (r && (r.finished || r.answered >= r.total)) {
        setQuestion(null);
        return;
      }
    }
    setLoading(true);
    const requestedKey = keyRef.current;
    try {
      const q = await api<PublicQuestion>('/practice/question', {
        body: {
          activity,
          mode: params.mode,
          difficulty: params.difficulty,
          categories: params.categories,
          taskRunId: params.taskRunId ?? undefined,
        },
      });
      if (keyRef.current === requestedKey) setQuestion(q);
    } catch (err) {
      setError(errorMessage(err));
      setQuestion(null);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activity, key, loadRun]);

  useEffect(() => {
    if (enabled) next();
  }, [next, enabled]);

  async function send(path: string, body: Record<string, unknown>): Promise<R | null> {
    if (!question) return null;
    setSubmitting(true);
    setError('');
    try {
      const res = await api<R>(path, { body: { questionId: question.id, ...body } });
      setResult(res);
      setTotals(res.totals);
      const graded = !('status' in res) || res.status === 'graded';
      if (res.firstAttempt && graded) {
        setStats((s) => ({
          score: s.score + res.points,
          correct: s.correct + (res.correct ? 1 : 0),
          incorrect: s.incorrect + (res.correct ? 0 : 1),
        }));
        if (params.taskRunId) loadRun().catch(() => {});
      }
      return res;
    } catch (err) {
      setError(errorMessage(err));
      return null;
    } finally {
      setSubmitting(false);
    }
  }

  async function finishTask() {
    if (!params.taskRunId) return null;
    try {
      const r = await api<TaskRunSummary>(`/tasks/runs/${params.taskRunId}/finish`, { body: {} });
      setFinished(r);
      return r;
    } catch (err) {
      setError(errorMessage(err));
      return null;
    }
  }

  const taskComplete = !!run && run.answered >= run.total;

  return {
    question,
    result,
    loading,
    submitting,
    error,
    stats,
    run,
    finished,
    taskComplete,
    next,
    retry: () => setResult(null),
    submit: (body: Record<string, unknown>) => send('/practice/answer', body),
    submitWrite: (body: Record<string, unknown>) => send('/practice/write', body),
    finishTask,
    setError,
  };
}
