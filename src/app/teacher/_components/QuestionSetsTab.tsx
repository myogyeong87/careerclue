"use client";

import { useEffect, useState } from "react";
import {
  createQuestionSet,
  deleteQuestionSet,
  duplicateQuestionSet,
  parseQuestionSetJson,
  questionSetToExportJson,
  subscribeQuestionSets,
} from "@/lib/questionSets";
import { DEFAULT_QUESTION_SET } from "@/lib/defaultQuestionSet";
import { DEFAULT_SCORING, type ClassInfo, type QuestionSet } from "@/lib/types";
import SetEditor from "./SetEditor";

function downloadJson(filename: string, content: string) {
  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** 문제 관리: 모든 반이 함께 쓰는 문제 세트 만들기·고치기 (어느 반에 쓸지는 학급 관리에서 고름) */
export default function QuestionSetsTab({ classes }: { classes: ClassInfo[] }) {
  const [sets, setSets] = useState<QuestionSet[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);

  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState("");
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(
    () => subscribeQuestionSets(setSets, (err) => setLoadError(err.message)),
    [],
  );

  const classesUsing = (set: QuestionSet) => classes.filter((c) => c.activeSetId === set.id);

  const handleDuplicate = async (set: QuestionSet) => {
    setBusyId(set.id);
    try {
      const newId = await duplicateQuestionSet(set);
      setEditingId(newId);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (set: QuestionSet) => {
    const using = classesUsing(set);
    const note =
      using.length > 0
        ? `\n\n${using.map((c) => c.name).join(", ")}에 이미 적용된 문제는 그대로 남아요.`
        : "";
    if (!window.confirm(`"${set.name}" 세트를 삭제할까요?${note}`)) return;
    setBusyId(set.id);
    try {
      await deleteQuestionSet(set.id);
      if (editingId === set.id) setEditingId(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleExport = (set: QuestionSet) => {
    downloadJson(`${set.name}.json`, questionSetToExportJson(set));
  };

  const handleCreateNew = async () => {
    const newId = await createQuestionSet({
      name: "새 세트",
      jobs: [],
      scoring: DEFAULT_SCORING,
    });
    setEditingId(newId);
  };

  const handleImportDefault = async () => {
    await createQuestionSet(DEFAULT_QUESTION_SET);
  };

  const handleImportSubmit = async () => {
    const result = parseQuestionSetJson(importText);
    if (!result.ok) {
      setImportErrors(result.errors);
      return;
    }
    await createQuestionSet(result.data);
    setImportText("");
    setImportErrors([]);
    setShowImport(false);
  };

  const handleBackFromEditor = (dirty: boolean) => {
    if (dirty && !window.confirm("저장하지 않은 변경사항이 있어요. 그래도 나갈까요?")) {
      return;
    }
    setEditingId(null);
  };

  const editingSet = editingId ? sets.find((s) => s.id === editingId) ?? null : null;

  if (editingId) {
    return editingSet ? (
      <SetEditor key={editingSet.id} initial={editingSet} onBack={handleBackFromEditor} />
    ) : (
      <p className="text-sm text-[var(--color-muted)]">불러오는 중...</p>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="rounded-[var(--radius-card)] bg-[var(--color-primary)]/10 px-4 py-3 text-sm">
        여기 있는 문제 세트는 <b>모든 반이 함께 써요.</b> 한 번 고치면 그 세트를 쓰는 반 모두에
        반영되니 반마다 따로 고칠 필요가 없어요. (이미 게임을 시작한 반은 진행 중인 문제가 바뀌지
        않도록 그대로 둬요.) 반마다 어떤 세트를 쓸지는 <b>학급 관리</b> 탭에서 골라요.
      </p>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={handleCreateNew}
          className="rounded-[var(--radius-card)] bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-[var(--color-on-primary)] hover:opacity-90"
        >
          새 세트 만들기
        </button>
        <button
          type="button"
          onClick={() => setShowImport((v) => !v)}
          className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-semibold hover:opacity-90"
        >
          JSON으로 가져오기
        </button>
        <button
          type="button"
          onClick={handleImportDefault}
          className="rounded-[var(--radius-card)] border border-[var(--color-primary)]/30 px-4 py-2 text-sm font-semibold hover:bg-[var(--color-surface)]"
        >
          기본 세트 20 가져오기
        </button>
      </div>

      {showImport && (
        <div className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <textarea
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder='{ "name": "...", "scoring": [100,80,60,40,20], "jobs": [...] }'
            rows={8}
            className="w-full rounded-lg border border-[var(--color-primary)]/30 bg-white p-3 font-mono text-xs outline-none focus:border-[var(--color-primary)]"
          />
          {importErrors.length > 0 && (
            <ul className="list-inside list-disc text-sm text-[var(--color-danger)]">
              {importErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleImportSubmit}
              className="rounded-lg bg-[var(--color-primary)] px-3 py-2 text-sm font-semibold text-[var(--color-on-primary)]"
            >
              가져오기
            </button>
            <button
              type="button"
              onClick={() => {
                setShowImport(false);
                setImportErrors([]);
              }}
              className="rounded-lg px-3 py-2 text-sm font-semibold"
            >
              취소
            </button>
          </div>
        </div>
      )}

      {loadError && <p className="text-sm text-[var(--color-danger)]">{loadError}</p>}

      <div
        className="grid gap-4"
        style={{ gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))" }}
      >
        {sets.map((set) => {
          const using = classesUsing(set);
          return (
            <div
              key={set.id}
              className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-card)]"
            >
              <h3 className="font-[family-name:var(--font-heading)] text-lg font-semibold">
                {set.name}
              </h3>
              <p className="text-sm text-[var(--color-muted)]">문제 {set.jobs.length}개</p>
              <div className="flex flex-wrap items-center gap-1 text-xs">
                {using.length > 0 ? (
                  <>
                    <span className="text-[var(--color-muted)]">쓰는 반</span>
                    {using.map((c) => (
                      <span
                        key={c.id}
                        className="rounded-full bg-[var(--color-primary)] px-2 py-0.5 font-semibold text-[var(--color-on-primary)]"
                      >
                        {c.name}
                      </span>
                    ))}
                  </>
                ) : (
                  <span className="text-[var(--color-muted)]">쓰는 반 없음</span>
                )}
              </div>
              <div className="mt-2 flex flex-wrap gap-2 text-sm">
                <button
                  type="button"
                  onClick={() => setEditingId(set.id)}
                  className="rounded-lg bg-[var(--color-primary)] px-3 py-1.5 font-semibold text-[var(--color-on-primary)]"
                >
                  편집
                </button>
                <button
                  type="button"
                  disabled={busyId === set.id}
                  onClick={() => handleDuplicate(set)}
                  className="rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 disabled:opacity-60"
                >
                  복제해서 수정
                </button>
                <button
                  type="button"
                  onClick={() => handleExport(set)}
                  className="rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5"
                >
                  내보내기
                </button>
                <button
                  type="button"
                  disabled={busyId === set.id}
                  onClick={() => handleDelete(set)}
                  className="rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 text-[var(--color-danger)] disabled:opacity-60"
                >
                  삭제
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {sets.length === 0 && !loadError && (
        <p className="text-sm text-[var(--color-muted)]">
          저장된 문제 세트가 없어요. 위 버튼으로 세트를 만들어보세요.
        </p>
      )}
    </div>
  );
}
