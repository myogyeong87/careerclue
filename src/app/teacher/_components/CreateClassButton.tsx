"use client";

import { useState } from "react";
import { createClass } from "@/lib/classes";
import Modal from "@/app/_components/Modal";
import ClassForm from "./ClassForm";

/** ＋ 새 반 버튼 + 만들기 창. 만든 뒤 새 반 ID를 onCreated로 알려줌 */
export default function CreateClassButton({
  prefixRequired,
  onCreated,
}: {
  prefixRequired: boolean;
  onCreated: (classId: string) => void;
}) {
  const [creating, setCreating] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setCreating(true)}
        className="rounded-lg border-2 border-dashed border-[var(--color-primary)] bg-white px-4 py-1.5 text-base font-semibold text-[var(--color-primary-ink)]"
      >
        ＋ 새 반
      </button>

      {creating && (
        <Modal onClose={() => setCreating(false)} className="w-full max-w-md">
          <h2 className="mb-4 text-2xl font-semibold">새 반 만들기</h2>
          <ClassForm
            prefixRequired={prefixRequired}
            submitLabel="만들기"
            onCancel={() => setCreating(false)}
            onSubmit={async (name, prefix) => {
              const result = await createClass(name, prefix, prefixRequired);
              if (!result.ok) return result.error;
              setCreating(false);
              onCreated(result.id);
              return null;
            }}
          />
        </Modal>
      )}
    </>
  );
}
