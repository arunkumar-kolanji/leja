import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '../utils/errors';
import { answerQuestion, nextQuestion, submitHandwriting } from '../utils/questionEngine';
import { finishTaskRun, getTaskRun } from '../utils/taskEngine';
import type { Stroke } from '../utils/handwriting';
import type { Activity, AnswerResult, Difficulty, HandwritingResult, Mode, PublicQuestion, TaskRunSummary } from '../types';
import type { CategoryId } from '../data/vocabulary';

export interface PracticeParams {
  mode: Mode | 'mixed';
  difficulty: Difficulty;
  categories: CategoryId[];
  taskRunId: string | null;
}

/** Drives a practice session: generates questions, grades answers, tracks score and task progress. */
export function usePractice<R extends AnswerResult | HandwritingResult = AnswerResult>(activity: Activity, params: PracticeParams, enabled = true) {
  const [question, setQuestion] = useState<PublicQuestion | null>(null);
  const [result, setResult] = useState<R | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [stats, setStats] = useState({ score: 0, correct: 0, incorrect: 0 });
  const [run, setRun] = useState<TaskRunSummary | null>(null);
  const [finished, setFinished] = useState<TaskRunSummary | null>(null);
  const key = JSON.stringify(params);

  const loadRun = useCallback(() => {
    if (!params.taskRunId) return null;
    const r = getTaskRun(params.taskRunId);
    setRun(r);
    if (r.finished) setFinished(r);
    return r;
  }, [params.taskRunId]);

  const next = useCallback(() => {
    setError('');
    setResult(null);
    if (params.taskRunId) {
      let r: TaskRunSummary | null = null;
      try {
        r = loadRun();
      } catch (err) {
        setError(errorMessage(err));
      }
      if (r && (r.finished || r.answered >= r.total)) {
        setQuestion(null);
        return;
      }
    }
    setLoading(true);
    try {
      setQuestion(
        nextQuestion({
          activity,
          mode: params.mode,
          difficulty: params.difficulty,
          categories: params.categories,
          taskRunId: params.taskRunId,
        }),
      );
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

  async function send(grade: () => R | Promise<R>): Promise<R | null> {
    if (!question) return null;
    setSubmitting(true);
    setError('');
    try {
      const res = await grade();
      setResult(res);
      const graded = !('status' in res) || res.status === 'graded';
      if (res.firstAttempt && graded) {
        setStats((s) => ({
          score: s.score + res.points,
          correct: s.correct + (res.correct ? 1 : 0),
          incorrect: s.incorrect + (res.correct ? 0 : 1),
        }));
        if (params.taskRunId) loadRun();
      }
      return res;
    } catch (err) {
      setError(errorMessage(err));
      return null;
    } finally {
      setSubmitting(false);
    }
  }

  function finishTask() {
    if (!params.taskRunId) return null;
    try {
      const r = finishTaskRun(params.taskRunId);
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
    /** Typed / chosen answer, or speech-recognition transcripts for "say" questions. */
    submit: (body: { answer?: string; transcripts?: string[] }) =>
      send(() => answerQuestion({ questionId: question!.id, ...body }) as R),
    submitWrite: (body: { cells: Stroke[][]; cellWidth: number; cellHeight: number }) =>
      send(() => submitHandwriting({ questionId: question!.id, ...body }) as Promise<R>),
    finishTask,
    setError,
  };
}
