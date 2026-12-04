"use client";

import { useEffect, useMemo, useState } from "react";
import { isRoundInProgress, subscribeGameState } from "@/lib/game";
import { useCountdownAutoStart } from "@/lib/useCountdownAutoStart";
import { subscribeRunSubmissions, subscribeStudentSubmissions } from "@/lib/submissions";
import { buildLeaderboard } from "@/lib/ranking";
import { PRACTICE_JOB, PRACTICE_SCORING } from "@/lib/practice";
import { EMPTY_GAME_STATE, type GameState, type Submission } from "@/lib/types";
import HowToPlay from "@/app/_components/HowToPlay";
import Countdown from "@/app/_components/Countdown";
import StudentRound from "./StudentRound";
import { useClassId } from "@/lib/classContext";

export default function GameView({
  studentId,
  studentName,
  onClassMissing,
}: {
  studentId: string;
  studentName: string;
  /** 선생님이 반을 지웠을 때 */
  onClassMissing: () => void;
}) {
  const classId = useClassId();
  const [game, setGame] = useState<GameState>(EMPTY_GAME_STATE);
  const [myAllSubmissions, setMyAllSubmissions] = useState<Submission[]>([]);

  useEffect(
    () => subscribeGameState(classId, setGame, onClassMissing),
    [classId, onClassMissing],
  );
  useCountdownAutoStart(classId, game);
  useEffect(
    () => subscribeStudentSubmissions(classId, studentId, setMyAllSubmissions),
    [classId, studentId],
  );

  // 점수·성적표 모두 이번 게임 문제만 (이전 게임 점수와 합치지 않음)
  const sortedMySubmissions = useMemo(
    () =>
      myAllSubmissions
        .filter((s) => s.runId === game.runId)
        .sort((a, b) => a.jobIndex - b.jobIndex),
    [myAllSubmissions, game.runId],
  );
  const myScore = useMemo(
    () => sortedMySubmissions.reduce((sum, s) => sum + s.score, 0),
    [sortedMySubmissions],
  );

  if (game.phase === "finished" && !game.rankRevealDone) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/dog.png" alt="탐정 강아지" className="h-28 w-28 motion-safe:animate-bounce" />
        <h1 className="text-3xl">앞 화면을 봐 주세요</h1>
        <p className="text-[var(--color-muted)]">곧 이번 시간 순위가 공개돼요!</p>
      </main>
    );
  }

  if (game.phase === "finished") {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 py-8">
        <div className="text-center">
          <h1 className="text-2xl">게임이 끝났어요!</h1>
          <MyRank studentId={studentId} runId={game.runId} />
          <p className="font-[family-name:var(--font-accent)] text-2xl text-[var(--color-primary-ink)]">
            내 점수 {myScore}점
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-[var(--color-muted)]">내 성적표</h2>
          <ul className="flex flex-col gap-1.5">
            {sortedMySubmissions.map((s) => {
              const title = s.jobTitle || game.jobs[s.jobIndex]?.title;
              return (
                <li
                  key={s.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 text-sm"
                >
                  <span className="font-semibold">
                    {title || `문제 ${s.jobIndex + 1}`}
                  </span>
                  <span
                    className={
                      s.correct
                        ? "font-semibold text-[var(--color-success-ink)]"
                        : "font-semibold text-[var(--color-danger)]"
                    }
                  >
                    {s.correct ? `정답 (+${s.score}점)` : "오답"}
                  </span>
                </li>
              );
            })}
            {sortedMySubmissions.length === 0 && (
              <li className="text-sm text-[var(--color-muted)]">제출한 문제가 없어요.</li>
            )}
          </ul>
        </div>

      </main>
    );
  }

  if (game.phase === "countdown" && game.countdownEndsAt) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/dog.png" alt="탐정 강아지" className="h-20 w-20" />
        <p className="text-lg text-[var(--foreground)]">곧 시작해요!</p>
        <Countdown endsAt={game.countdownEndsAt} />
      </main>
    );
  }

  if (game.practice && !isRoundInProgress(game)) {
    const practice = game.practice;
    return (
      <StudentRound
        key={practice.roundId}
        kind="practice"
        runId={null}
        studentId={studentId}
        studentName={studentName}
        roundId={practice.roundId}
        jobIndex={0}
        job={PRACTICE_JOB}
        scoring={PRACTICE_SCORING}
        hintsOpen={practice.hintsOpen}
        initialsRevealed={practice.initialsRevealed}
        charCountRevealed={practice.charCountRevealed}
        revealed={practice.phase === "revealed"}
        header={
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full border-2 border-[var(--color-secondary)] bg-[var(--color-secondary)]/20 px-4 py-1 font-[family-name:var(--font-accent)] text-xl">
              🧪 연습
            </span>
            <span className="text-sm text-[var(--color-muted)]">점수에 반영되지 않아요</span>
          </div>
        }
      />
    );
  }

  if (game.jobs.length === 0 || game.phase === "idle" || !game.roundId) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center gap-4 px-4 py-8 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/dog.png" alt="탐정 강아지" className="h-24 w-24" />
        <h1 className="text-2xl">
          {studentName}({studentId})님, 안녕하세요!
        </h1>
        <p className="text-sm text-[var(--color-muted)]">
          게임이 곧 시작돼요. 기다리는 동안 게임 방법을 읽어보세요!
        </p>
        <div className="w-full text-left">
          <HowToPlay />
        </div>
      </main>
    );
  }

  return (
    <StudentRound
      key={game.roundId}
      kind="game"
      runId={game.runId}
      studentId={studentId}
      studentName={studentName}
      roundId={game.roundId}
      jobIndex={game.currentIndex}
      job={game.jobs[game.currentIndex]}
      scoring={game.scoring}
      hintsOpen={game.hintsOpen}
      initialsRevealed={game.initialsRevealed}
      charCountRevealed={game.charCountRevealed}
      revealed={game.phase === "revealed"}
      header={
        <div className="flex items-center justify-between gap-2">
          <span className="text-lg font-semibold text-[var(--color-muted)]">
            문제 {game.currentIndex + 1} / {game.jobs.length}
          </span>
          <span className="rounded-full bg-[var(--color-primary)] px-4 py-1.5 font-[family-name:var(--font-accent)] text-xl text-[var(--color-on-primary)] shadow-[var(--shadow-card)]">
            ⭐ {myScore}점
          </span>
        </div>
      }
      footer={
        <div className="flex items-center justify-between rounded-[var(--radius-card)] border-2 border-[var(--color-primary)] bg-[var(--color-surface)] px-5 py-3 shadow-[var(--shadow-card)]">
          <span className="text-xl font-semibold">내 점수</span>
          <span className="font-[family-name:var(--font-accent)] text-4xl text-[var(--color-primary-ink)]">
            {myScore}점
          </span>
        </div>
      }
    />
  );
}

/** 전체 순위표가 공개된 뒤 내 순위만 보여줌 (다른 학생의 이름·점수는 표시하지 않음) */
function MyRank({ studentId, runId }: { studentId: string; runId: string | null }) {
  const classId = useClassId();
  const [all, setAll] = useState<Submission[]>([]);
  useEffect(() => subscribeRunSubmissions(classId, runId, setAll), [classId, runId]);
  const me = useMemo(
    () => buildLeaderboard(all).find((e) => e.studentId === studentId),
    [all, studentId],
  );
  if (!me) return null;
  return (
    <p className="my-2 font-[family-name:var(--font-accent)] text-5xl text-[var(--foreground)]">
      {me.rank === 1 ? "👑 " : ""}
      {me.rank}위
    </p>
  );
}
