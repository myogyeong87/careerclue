"use client";

import { useState } from "react";
import QuestionSetsTab from "./QuestionSetsTab";
import ClassForm from "./ClassForm";
import ClassQuestionSection from "./ClassQuestionSection";
import CreateClassButton from "./CreateClassButton";
import {
  DeleteAllClassesSection,
  DeleteClassSection,
  LegacyDataSection,
  StudentRosterSection,
} from "./ClassDataSections";
import { DEFAULT_LOBBY_CAPACITY, useLobbyCapacity } from "@/lib/lobbyCapacity";
import { setAssignMode, updateClassInfo } from "@/lib/classes";
import { resetClassGame } from "@/lib/game";
import { ClassIdProvider } from "@/lib/classContext";
import type { ClassAssignMode, ClassInfo } from "@/lib/types";

const SECTION =
  "flex flex-col gap-2 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4";

type SettingsTab = "class" | "questions" | "common";

const TABS: { id: SettingsTab; label: string }[] = [
  { id: "class", label: "🏫 학급 관리" },
  { id: "questions", label: "📚 문제 관리" },
  { id: "common", label: "🔧 공통 설정" },
];

/** 설정 화면: 수업 화면과 분리. 반 표시는 학급 관리 탭 안에만 있음 */
export default function SettingsPanel({
  classes,
  initialClassId,
  assignMode,
  onClose,
}: {
  classes: ClassInfo[];
  /** 학급 관리에서 처음 보여줄 반 (수업 화면에서 고른 반) */
  initialClassId: string | null;
  assignMode: ClassAssignMode;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<SettingsTab>("class");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">⚙ 설정</h1>
        <button
          type="button"
          onClick={onClose}
          className="rounded-[var(--radius-card)] bg-[var(--color-primary)] px-5 py-2 text-base font-semibold text-[var(--color-on-primary)]"
        >
          ← 수업 화면으로
        </button>
      </div>

      <div role="tablist" className="flex w-fit flex-wrap gap-1 rounded-[var(--radius-card)] bg-[var(--color-border)]/50 p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-[var(--radius-card)] px-5 py-2 text-lg font-semibold transition ${
              tab === t.id
                ? "bg-white text-[var(--foreground)] shadow-[var(--shadow-card)]"
                : "text-[var(--color-muted)] hover:text-[var(--foreground)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "questions" ? (
        <QuestionSetsTab classes={classes} />
      ) : tab === "common" ? (
        <CommonSettings assignMode={assignMode} />
      ) : (
        <ClassManagement
          classes={classes}
          initialClassId={initialClassId}
          assignMode={assignMode}
          onOpenQuestions={() => setTab("questions")}
        />
      )}
    </div>
  );
}

/** 학급 관리: 반 목록에서 고른 반 하나의 설정 (수업 화면의 반과는 따로 고름) */
function ClassManagement({
  classes,
  initialClassId,
  assignMode,
  onOpenQuestions,
}: {
  classes: ClassInfo[];
  initialClassId: string | null;
  assignMode: ClassAssignMode;
  onOpenQuestions: () => void;
}) {
  const [managedId, setManagedId] = useState(initialClassId);
  const prefixRequired = assignMode === "auto";
  // 고른 반이 지워졌으면 첫 번째 반
  const managed = classes.find((c) => c.id === managedId) ?? classes[0] ?? null;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {classes.map((c) => {
          const active = c.id === managed?.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setManagedId(c.id)}
              aria-pressed={active}
              className={`flex items-center gap-1.5 rounded-lg border-2 px-4 py-1.5 text-base font-semibold transition ${
                active
                  ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                  : "border-[var(--color-border)] bg-white hover:border-[var(--color-primary)]"
              }`}
            >
              {c.name}
              {c.inProgress && <span className="text-xs font-normal opacity-80">진행 중</span>}
              {prefixRequired && !c.prefix && (
                <span
                  className="h-2 w-2 rounded-full bg-[var(--color-danger)]"
                  title="학번 접두사 없음"
                  aria-label="학번 접두사 없음"
                />
              )}
            </button>
          );
        })}
        <CreateClassButton prefixRequired={prefixRequired} onCreated={setManagedId} />
      </div>

      {managed ? (
        <ClassIdProvider key={managed.id} classId={managed.id}>
          {prefixRequired && !managed.prefix && (
            <p className="rounded-lg bg-[var(--color-danger)]/15 px-3 py-2 text-sm font-semibold text-[var(--color-danger)]">
              학번 접두사가 없어 학생이 이 반에 들어올 수 없어요. 아래 반 정보에서 정해주세요.
            </p>
          )}
          <ClassQuestionSection classInfo={managed} onOpenQuestions={onOpenQuestions} />
          <GameResetSection classInfo={managed} />
          <ClassInfoSection classInfo={managed} assignMode={assignMode} />
          <StudentRosterSection classInfo={managed} />
          <DeleteClassSection classInfo={managed} />
        </ClassIdProvider>
      ) : (
        <p className="text-base text-[var(--color-muted)]">
          <b>＋ 새 반</b>을 눌러 수업할 반을 만들어주세요.
        </p>
      )}
    </>
  );
}

/** 공통 설정: 모든 반에 똑같이 적용되는 설정 */
function CommonSettings({ assignMode }: { assignMode: ClassAssignMode }) {
  const [capacity, setCapacity] = useLobbyCapacity();

  return (
    <>
      <p className="text-sm text-[var(--color-muted)]">아래 설정은 모든 반에 똑같이 적용돼요.</p>

      <AssignModeSection assignMode={assignMode} />

      <div className={SECTION}>
        <h3 className="text-sm font-semibold">학생 정원</h3>
        <p className="text-sm text-[var(--color-muted)]">
          대기 화면의 &ldquo;입장 N / 정원&rdquo;에 쓰이는 숫자예요. (기본 {DEFAULT_LOBBY_CAPACITY}명, 이 기기에 저장)
        </p>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="number"
            min={1}
            max={200}
            value={capacity}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (Number.isFinite(n) && n > 0) setCapacity(n);
            }}
            className="w-24 rounded-lg border border-[var(--color-primary)]/30 bg-white px-3 py-1.5 text-base outline-none focus:border-[var(--color-primary)]"
          />
          명
        </label>
      </div>

      <LegacyDataSection />

      <DeleteAllClassesSection />
    </>
  );
}

/** 선택한 반의 이름·학번 접두사 고치기 */
function ClassInfoSection({
  classInfo,
  assignMode,
}: {
  classInfo: ClassInfo;
  assignMode: ClassAssignMode;
}) {
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);

  return (
    <div className={SECTION}>
      <h3 className="text-sm font-semibold">반 정보 · {classInfo.name}</h3>
      {editing ? (
        <ClassForm
          key={classInfo.id}
          initialName={classInfo.name}
          initialPrefix={classInfo.prefix}
          prefixRequired={assignMode === "auto"}
          submitLabel="저장"
          onCancel={() => setEditing(false)}
          onSubmit={async (name, prefix) => {
            const result = await updateClassInfo(
              classInfo.id,
              name,
              prefix,
              assignMode === "auto",
            );
            if (!result.ok) return result.error;
            setEditing(false);
            setSaved(true);
            return null;
          }}
        />
      ) : (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span>
            반 이름 <b>{classInfo.name}</b>
          </span>
          <span>
            학번 접두사 <b>{classInfo.prefix || "없음"}</b>
          </span>
          <button
            type="button"
            onClick={() => {
              setEditing(true);
              setSaved(false);
            }}
            className="rounded-lg border border-[var(--color-border)] bg-white px-3 py-1 font-semibold"
          >
            고치기
          </button>
          {saved && <span className="text-[var(--color-success-ink)]">저장했어요</span>}
        </div>
      )}
    </div>
  );
}

/** 게임 초기화: 점수·제출 기록을 지우고 첫 문제 전으로. 문제 세트와 학생 명단은 남김 */
function GameResetSection({ classInfo }: { classInfo: ClassInfo }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const handleReset = async () => {
    if (busy) return;
    const warning = classInfo.inProgress
      ? "\n\n지금 게임이 진행 중이에요. 진행 중인 게임도 처음으로 돌아가요."
      : "";
    if (
      !window.confirm(
        `${classInfo.name}의 게임을 초기화할까요? 점수와 제출 기록이 지워지고 첫 문제 전으로 돌아가요. 적용된 문제와 학생 명단은 그대로예요.${warning}`,
      )
    ) {
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await resetClassGame(classInfo.id);
      setMessage(`${classInfo.name}의 게임을 초기화했어요.`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "초기화하지 못했어요. 다시 시도해주세요.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={SECTION}>
      <h3 className="text-sm font-semibold">게임 초기화 · {classInfo.name}</h3>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <button
          type="button"
          disabled={busy}
          onClick={handleReset}
          className="rounded-lg border-2 border-[var(--color-danger)] bg-white px-3 py-1 font-semibold text-[var(--color-danger)] disabled:opacity-50"
        >
          {busy ? "초기화 중..." : "게임 초기화"}
        </button>
        <span className="text-[var(--color-muted)]">
          점수와 제출 기록을 지우고 첫 문제 전으로 되돌려요. 적용된 문제와 학생 명단은 그대로예요.
        </span>
        {message && <span className="w-full">{message}</span>}
      </div>
    </div>
  );
}

const ASSIGN_OPTIONS: { mode: ClassAssignMode; label: string; description: string }[] = [
  {
    mode: "auto",
    label: "학번으로 자동 배정 (기본)",
    description: "학번 4자리(학년·반·번호 2자리)의 앞 두 자리와 같은 접두사의 반으로 바로 들어가요.",
  },
  {
    mode: "manual",
    label: "학생이 반을 직접 고르기",
    description: "반 번호가 10 이상이라 4자리 학번 규칙이 맞지 않을 때 쓰세요. 입장 화면에 반 목록이 나와요.",
  },
];

/** 학생 반 배정 방식 (모든 학생 기기에 적용되므로 Firestore에 저장) */
function AssignModeSection({ assignMode }: { assignMode: ClassAssignMode }) {
  return (
    <div className={SECTION}>
      <h3 className="text-sm font-semibold">학생 반 배정 방식</h3>
      {ASSIGN_OPTIONS.map((o) => (
        <label key={o.mode} className="flex items-start gap-2 text-sm">
          <input
            type="radio"
            name="assignMode"
            checked={assignMode === o.mode}
            onChange={() => setAssignMode(o.mode)}
            className="mt-1"
          />
          <span>
            <b>{o.label}</b>
            <br />
            <span className="text-[var(--color-muted)]">{o.description}</span>
          </span>
        </label>
      ))}
    </div>
  );
}
