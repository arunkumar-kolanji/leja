import type { Difficulty } from '../../shared/types';
import { CATEGORIES, type CategoryId } from '../../shared/vocab';
import { Select } from './ui';

export function PracticeControls({
  difficulty,
  onDifficulty,
  category,
  onCategory,
  disabled,
  exclude = [],
}: {
  difficulty: Difficulty;
  onDifficulty: (d: Difficulty) => void;
  category: CategoryId | 'all';
  onCategory: (c: CategoryId | 'all') => void;
  disabled?: boolean;
  exclude?: CategoryId[];
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:w-auto">
      <Select label="Difficulty" value={difficulty} onChange={(v) => !disabled && onDifficulty(v as Difficulty)}>
        <option value="beginner">Beginner</option>
        <option value="intermediate">Intermediate</option>
        <option value="advanced">Advanced</option>
      </Select>
      <Select label="Category" value={category} onChange={(v) => !disabled && onCategory(v as CategoryId | 'all')}>
        <option value="all">All categories</option>
        {CATEGORIES.filter((c) => !exclude.includes(c.id)).map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </Select>
    </div>
  );
}
