"use client";

import { useEffect, useMemo, useState } from "react";
import { subscribeQuestionSets } from "@/lib/questionSets";
import {
  applyRandomPoolToGame,
  applySetToGame,
  buildUniqueJobPool,
  isRoundInProgress,
  subscribeGameState,
} from "@/lib/game";
import { useClassId } from "@/lib/classContext";
import type { ClassInfo, GameState, QuestionSet } from "@/lib/types";

const SECTION =
  "flex flex-col gap-3 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4";

/** 문제 수 입력을 파싱. 빈 값이면 null(=전체 적용), 유효하지 않으면 undefined 반환 */
function parseCountInput(raw: string): number | null | undefined {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return Math.floor(n);
}

/** 학급 관리: 이 반에서 쓸 문제 세트 고르기 (세트 내용 고치기는 문제 관리 탭) */
export default function ClassQuestionSection({
  classInfo,
  onOpenQuestions,
}: {
  classInfo: ClassInfo;
  onOpenQuestions: () => void;
}) {
  const classId = useClassId();
  const [sets, setSets] = useState<QuestionSet[]>([]);
  const [game, setGame] = useState<GameState | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [randomCounts, setRandomCounts] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => subscribeQuestionSets(setSets), []);
  useEffect(() => subscribeGameState(classId, setGame), [classId]);

  const uniquePool = useMemo(() => buildUniqueJobPool(sets), [sets]);
  const POOL_ID = "__pool__";

  const confirmIfRoundInProgress = () => {
    if (game && isRoundInProgress(game)) {
      return window.confirm(
        `${classInfo.name}에서 게임이 진행 중이에요. 그래도 문제를 바꿀까요? (누적 점수는 남아요)`,
      );
    }
    return true;
  };

  const handleApply = async (id: string, available: number, apply: (count: number | null) => Promise<void>) => {
    const count = parseCountInput(randomCounts[id] ?? "");
    if (count === undefined) {
      setMessage("문제 수는 1 이상의 숫자로 입력해주세요.");
      return;
    }
    if (available === 0) {
      setMessage("적용할 수 있는 문제가 없어요.");
      return;
    }
    if (!confirmIfRoundInProgress()) return;
    setBusyId(id);
    setMessage(null);
    try {
      await apply(count);
      setMessage(
        count != null && count > available
          ? `${classInfo.name}에 적용했어요. (문제 수가 최대 ${available}개로 제한됐어요)`
          : `${classInfo.name}에 적용했어요.`,
      );
    } finally {
      setBusyId(null);
    }
  };

  const activeSet = game?.activeSetId ? sets.find((s) => s.id === game.activeSetId) : null;
  const currentLabel = !game || game.jobs.length === 0
    ? "아직 없음"
    : activeSet
      ? activeSet.name
      : game.activeSetId
        ? "삭제된 세트"
        : "전체 세트 통합 랜덤";

  const countInput = (id: string) => (
    <input
      type="number"
      min={1}
      value={randomCounts[id] ?? ""}
      onChange={(e) => {
        setRandomCounts((m) => ({ ...m, [id]: e.target.value }));
        setMessage(null);
      }}
      placeholder="전체"
      aria-label="문제 수 (비우면 전체)"
      className="w-20 rounded-lg border border-[var(--color-primary)]/30 bg-white px-2 py-1.5 text-sm outline-none focus:border-[var(--color-primary)]"
    />
  );

  return (
    <div className={SECTION}>
      <h3 className="text-sm font-semibold">이 반에서 쓸 문제 · {classInfo.name}</h3>
      <p className="text-base">
        지금 적용된 문제: <b>{currentLabel}</b>
        {game && game.jobs.length > 0 && (
          <span className="text-[var(--color-muted)]"> ({game.jobs.length}문제)</span>
        )}
      </p>
      <p className="text-xs text-[var(--color-muted)]">
        문제 수를 비우면 세트 전체를 순서대로, 숫자를 넣으면 그만큼 무작위로 뽑아요. 세트 내용을
        고치려면{" "}
        <button type="button" onClick={onOpenQuestions} className="font-semibold underline">
          문제 관리
        </button>{" "}
        탭으로 가세요. 다른 반에는 영향이 없어요.
      </p>

      {sets.length === 0 ? (
        <p className="text-sm text-[var(--color-muted)]">
          아직 문제 세트가 없어요. 문제 관리 탭에서 먼저 만들어주세요.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-[var(--color-border)] rounded-lg border border-[var(--color-border)] bg-white">
          {sets.map((set) => {
            const isActive = game?.activeSetId === set.id && game.jobs.length > 0;
            return (
              <li key={set.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                <span className="min-w-0 flex-1 font-semibold">
                  {set.name}{" "}
                  <span className="font-normal text-[var(--color-muted)]">· {set.jobs.length}문제</span>
                  {isActive && (
                    <span className="ml-2 rounded-full bg-[var(--color-primary)] px-2 py-0.5 text-xs text-[var(--color-on-primary)]">
                      적용됨
                    </span>
                  )}
                </span>
                {countInput(set.id)}
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() =>
                    handleApply(set.id, set.jobs.length, (count) => applySetToGame(classId, set, count))
                  }
                  className="rounded-lg bg-[var(--color-primary)] px-3 py-1.5 font-semibold text-[var(--color-on-primary)] disabled:opacity-60"
                >
                  {isActive ? "다시 적용" : "이 반에 적용"}
                </button>
              </li>
            );
          })}
          <li className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
            <span className="min-w-0 flex-1 font-semibold">
              전체 세트 통합 랜덤{" "}
              <span className="font-normal text-[var(--color-muted)]">
                · 모든 세트 합쳐서 {uniquePool.length}문제 (같은 직업은 하나만)
              </span>
            </span>
            {countInput(POOL_ID)}
            <button
              type="button"
              disabled={busyId !== null}
              onClick={() =>
                handleApply(POOL_ID, uniquePool.length, (count) =>
                  applyRandomPoolToGame(classId, uniquePool, count),
                )
              }
              className="rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 font-semibold text-[var(--color-primary-ink)] disabled:opacity-60"
            >
              이 반에 적용
            </button>
          </li>
        </ul>
      )}
      {message && <p className="text-sm">{message}</p>}
    </div>
  );
}
