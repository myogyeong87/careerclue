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

/** 드롭다운에서 "전체 세트 통합 랜덤"을 뜻하는 값 */
const POOL_ID = "__pool__";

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
  /** 드롭다운에서 고른 세트. 고르기 전이면 null → 지금 적용된 세트(없으면 첫 세트)를 보여줌 */
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [countText, setCountText] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => subscribeQuestionSets(setSets), []);
  useEffect(() => subscribeGameState(classId, setGame), [classId]);

  const uniquePool = useMemo(() => buildUniqueJobPool(sets), [sets]);

  const hasJobs = !!game && game.jobs.length > 0;
  const activeSet = game?.activeSetId ? sets.find((s) => s.id === game.activeSetId) : undefined;
  const currentLabel = !hasJobs
    ? "아직 없음"
    : activeSet
      ? activeSet.name
      : game.activeSetId
        ? "삭제된 세트"
        : "전체 세트 통합 랜덤";

  const defaultId = activeSet?.id ?? (hasJobs && !game.activeSetId ? POOL_ID : sets[0]?.id ?? POOL_ID);
  const selectedId =
    pickedId && (pickedId === POOL_ID || sets.some((s) => s.id === pickedId)) ? pickedId : defaultId;
  const selectedSet = sets.find((s) => s.id === selectedId);
  const available = selectedSet ? selectedSet.jobs.length : uniquePool.length;

  const handleApply = async () => {
    const count = parseCountInput(countText);
    if (count === undefined) {
      setMessage("문제 수는 1 이상의 숫자로 입력해주세요.");
      return;
    }
    if (available === 0) {
      setMessage("적용할 수 있는 문제가 없어요.");
      return;
    }
    if (
      game &&
      isRoundInProgress(game) &&
      !window.confirm(
        `${classInfo.name}에서 게임이 진행 중이에요. 그래도 문제를 바꿀까요? 새 게임으로 시작해서 점수는 0점부터 다시 세요.`,
      )
    ) {
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      if (selectedSet) await applySetToGame(classId, selectedSet, count);
      else await applyRandomPoolToGame(classId, uniquePool, count);
      setMessage(
        count != null && count > available
          ? `${classInfo.name}에 적용했어요. (문제 수가 최대 ${available}개로 제한됐어요)`
          : `${classInfo.name}에 적용했어요.`,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={SECTION}>
      <h3 className="text-sm font-semibold">이 반에서 쓸 문제 · {classInfo.name}</h3>
      <p className="text-base">
        지금 적용된 문제: <b>{currentLabel}</b>
        {hasJobs && <span className="text-[var(--color-muted)]"> ({game.jobs.length}문제)</span>}
      </p>

      {sets.length === 0 ? (
        <p className="text-sm text-[var(--color-muted)]">
          아직 문제 세트가 없어요.{" "}
          <button type="button" onClick={onOpenQuestions} className="font-semibold underline">
            문제 관리
          </button>{" "}
          탭에서 먼저 만들어주세요.
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <select
            aria-label="적용할 문제 세트"
            value={selectedId}
            onChange={(e) => {
              setPickedId(e.target.value);
              setMessage(null);
            }}
            className="min-w-0 max-w-full flex-1 rounded-lg border-2 border-[var(--color-border)] bg-white px-3 py-2 text-base font-semibold sm:flex-none"
          >
            {sets.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · {s.jobs.length}문제
              </option>
            ))}
            <option value={POOL_ID}>
              전체 세트 통합 랜덤 · {uniquePool.length}문제 (같은 직업은 하나만)
            </option>
          </select>
          <label className="flex items-center gap-1">
            <input
              type="number"
              min={1}
              value={countText}
              onChange={(e) => {
                setCountText(e.target.value);
                setMessage(null);
              }}
              placeholder="전체"
              className="w-20 rounded-lg border border-[var(--color-primary)]/30 bg-white px-2 py-2 outline-none focus:border-[var(--color-primary)]"
            />
            문제
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={handleApply}
            className="rounded-lg bg-[var(--color-primary)] px-4 py-2 font-semibold text-[var(--color-on-primary)] disabled:opacity-60"
          >
            {busy ? "적용 중..." : "이 반에 적용"}
          </button>
        </div>
      )}
      <p className="text-xs text-[var(--color-muted)]">
        문제 수를 비우면 세트 전체를 순서대로, 숫자를 넣으면 그만큼 무작위로 뽑아요. 다른 반에는
        영향이 없어요. 세트 내용 고치기는{" "}
        <button type="button" onClick={onOpenQuestions} className="font-semibold underline">
          문제 관리
        </button>{" "}
        탭에서 해요.
      </p>
      {message && <p className="text-sm">{message}</p>}
    </div>
  );
}
