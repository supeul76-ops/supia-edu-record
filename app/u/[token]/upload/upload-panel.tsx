"use client";

import { upload } from "@vercel/blob/client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { confirmUploadAction, prepareUploadAction } from "../../../upload-actions";
import {
  MAX_FILES_PER_UPLOAD,
  MAX_PHOTO_BYTES,
  checkFile,
  storedExtension,
} from "@/lib/rules";

/*
 * 강사 업로드 화면 (휴대폰에서 동작).
 * 1) 개수·형식·크기 검사 → 2) HEIC는 JPG로 바꾸기 → 3) 똑같은 파일 알아보는 지문 계산
 * → 4) 서버가 이름을 정해 주면 창고로 바로 올리기 (실패하면 3번 더 시도) → 5) 저장 확인
 */

type Status = "waiting" | "preparing" | "uploading" | "done" | "duplicate" | "rejected" | "failed";
type Item = {
  key: number;
  name: string; // 고른 파일의 원래 이름 (화면에만 보이고 저장하지 않음)
  file?: File; // 올릴 파일 (HEIC는 바꾼 JPG)
  ext?: string;
  fingerprint?: string;
  status: Status;
  reason?: string;
  fileId?: string;
  pathname?: string;
  contentType?: string;
  loaded: number;
};

const RETRIES = 3; // 실패하면 자동으로 다시 시도하는 횟수 (PRD must 1 규칙 11)
const PARALLEL = 2; // 동시에 올리는 개수
const SAMPLE = 4 * 1024 * 1024; // 지문 계산에 쓰는 앞·뒤 조각 크기

// 똑같은 파일 알아보는 지문: 크기 + 앞 4MB + 뒤 4MB의 SHA-256 (큰 동영상도 휴대폰에서 빠르게 계산)
async function fingerprintOf(file: File): Promise<string> {
  const headPart = file.slice(0, SAMPLE);
  const tailPart = file.size > SAMPLE * 2 ? file.slice(file.size - SAMPLE) : new Blob();
  const data = await new Blob([`${file.size}:`, headPart, ":", tailPart]).arrayBuffer();
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// 아이폰 HEIC 사진을 JPG로 바꾸기 (PLAN B4)
async function heicToJpg(file: File): Promise<File> {
  const heic2any = (await import("heic2any")).default;
  const out = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.92 });
  const blob = Array.isArray(out) ? out[0] : out;
  return new File([blob], file.name.replace(/\.heic$/i, ".jpg"), { type: "image/jpeg" });
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function UploadPanel({ token }: { token: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const keyRef = useRef(0);

  const update = (key: number, patch: Partial<Item>) =>
    setItems((list) => list.map((it) => (it.key === key ? { ...it, ...patch } : it)));

  // 창고에 올리기 (실패하면 1·2·4초 쉬고 다시, 모두 4번까지) + 저장 확인
  async function sendOne(it: Item): Promise<void> {
    update(it.key, { status: "uploading", loaded: 0, reason: undefined });
    for (let attempt = 0; attempt <= RETRIES; attempt++) {
      try {
        await upload(it.pathname!, it.file!, {
          access: "private",
          handleUploadUrl: `/u/${token}/blob`,
          contentType: it.contentType,
          multipart: it.file!.size > 10 * 1024 * 1024,
          onUploadProgress: ({ loaded }) => update(it.key, { loaded }),
        });
        const res = await confirmUploadAction(token, it.fileId!);
        if ("error" in res) throw new Error(res.error);
        if (res.status === "duplicate") return update(it.key, { status: "duplicate", loaded: it.file!.size });
        if (res.status === "stored") return update(it.key, { status: "done", loaded: it.file!.size });
        throw new Error("저장 확인 실패");
      } catch (error) {
        // 이미 올라간 자리인데 확인만 실패한 경우: 확인만 다시 해 본다
        if (error instanceof Error && /already exists/i.test(error.message)) {
          const res = await confirmUploadAction(token, it.fileId!).catch(() => null);
          if (res && "status" in res && res.status !== "missing") {
            return update(it.key, { status: res.status === "stored" ? "done" : "duplicate", loaded: it.file!.size });
          }
        }
        if (attempt === RETRIES) {
          return update(it.key, { status: "failed", reason: "인터넷 연결을 확인한 뒤 다시 올려 주세요", loaded: 0 });
        }
        await wait(1000 * 2 ** attempt);
      }
    }
  }

  // 서버에 이름을 받고(중복 거르기), 준비된 것만 올린다
  async function prepareAndSend(list: Item[]) {
    const res = await prepareUploadAction(
      token,
      list.map((it) => ({ fingerprint: it.fingerprint!, size: it.file!.size, ext: it.ext! })),
    ).catch(() => ({ error: "인터넷 연결을 확인한 뒤 다시 올려 주세요" }));
    if ("error" in res) {
      list.forEach((it) => update(it.key, { status: "failed", reason: res.error }));
      return;
    }
    const ready: Item[] = [];
    for (const r of res.results) {
      const it = list[r.index];
      if (r.status === "ready") {
        const next = { ...it, fileId: r.fileId, pathname: r.pathname, contentType: r.contentType };
        update(it.key, { fileId: r.fileId, pathname: r.pathname, contentType: r.contentType, status: "uploading" });
        ready.push(next);
      } else if (r.status === "duplicate") {
        update(it.key, { status: "duplicate" });
      } else {
        update(it.key, { status: "rejected", reason: r.reason });
      }
    }
    await runQueue(ready);
  }

  async function runQueue(list: Item[]) {
    const queue = [...list];
    await Promise.all(
      Array.from({ length: PARALLEL }, async () => {
        for (let it = queue.shift(); it; it = queue.shift()) await sendOne(it);
      }),
    );
  }

  async function onPick(fileList: FileList | null) {
    if (!fileList || fileList.length === 0 || busy) return;
    const files = [...fileList];
    if (inputRef.current) inputRef.current.value = "";
    if (files.length > MAX_FILES_PER_UPLOAD) {
      setNotice(`한 번에 최대 ${MAX_FILES_PER_UPLOAD}개까지 올릴 수 있습니다. ${files.length}개를 고르셨어요. 나눠서 올려 주세요.`);
      return;
    }
    setNotice(null);
    setBusy(true);

    const fresh: Item[] = files.map((f) => ({ key: ++keyRef.current, name: f.name, status: "preparing", loaded: 0 }));
    setItems(fresh);

    // 검사·변환·지문
    const good: Item[] = [];
    for (let i = 0; i < files.length; i++) {
      const it = fresh[i];
      let file = files[i];
      const check = checkFile(file.name, file.size);
      if (!check.ok) {
        update(it.key, { status: "rejected", reason: check.reason });
        continue;
      }
      try {
        if (check.ext === "heic") {
          file = await heicToJpg(file);
          if (file.size > MAX_PHOTO_BYTES) throw new Error("사진은 1장당 30MB까지입니다");
        }
        const ready = { ...it, file, ext: storedExtension(check.ext), fingerprint: await fingerprintOf(file) };
        update(it.key, { file: ready.file, ext: ready.ext, fingerprint: ready.fingerprint });
        good.push(ready);
      } catch (error) {
        const reason = error instanceof Error && error.message.includes("30MB") ? error.message : "HEIC 사진을 JPG로 바꾸지 못했습니다";
        update(it.key, { status: "rejected", reason });
      }
    }

    if (good.length > 0) await prepareAndSend(good);
    setBusy(false);
    router.refresh(); // 업로드 기록·파일 목록 새로 고침
  }

  // [실패한 것만 다시 올리기] (PLAN B7)
  async function retryFailed() {
    const failed = items.filter((it) => it.status === "failed" && it.file);
    if (failed.length === 0 || busy) return;
    setBusy(true);
    const prepared = failed.filter((it) => it.fileId);
    const unprepared = failed.filter((it) => !it.fileId);
    if (unprepared.length > 0) await prepareAndSend(unprepared);
    await runQueue(prepared);
    setBusy(false);
    router.refresh();
  }

  const count = (s: Status) => items.filter((it) => it.status === s).length;
  const sending = items.filter((it) => it.file && (it.status === "uploading" || it.status === "done"));
  const total = sending.reduce((sum, it) => sum + it.file!.size, 0);
  const loaded = sending.reduce((sum, it) => sum + it.loaded, 0);
  const percent = total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : 0;
  const problems = items.filter((it) => it.status === "rejected" || it.status === "failed" || it.status === "duplicate");

  return (
    <div className="flex flex-col gap-4">
      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".jpg,.jpeg,.png,.heic,.mp4,.mov,image/jpeg,image/png,image/heic,video/mp4,video/quicktime"
        className="hidden"
        onChange={(e) => onPick(e.target.files)}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className="inline-flex h-14 items-center justify-center rounded-lg bg-brand text-lg font-medium text-white hover:bg-brand-strong disabled:opacity-60"
      >
        {busy ? "올리는 중… 화면을 닫지 마세요" : "사진·동영상 고르기"}
      </button>

      {notice && <p role="alert" className="rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn">{notice}</p>}

      {items.length > 0 && (
        <>
          <div>
            <div className="mb-1 flex justify-between text-xs text-muted">
              <span>{busy ? "올리는 중" : "끝"}</span>
              <span>
                {count("done")} / {items.length - count("rejected") - count("duplicate")}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-background">
              <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${busy ? percent : count("done") > 0 ? 100 : percent}%` }} />
            </div>
          </div>

          <ul className="grid grid-cols-3 gap-2 text-center text-sm">
            <li className="rounded-lg bg-brand-soft py-2 text-brand">
              올림<br />
              <b>{count("done")}</b>
            </li>
            <li className="rounded-lg bg-background py-2 text-muted">
              제외<br />
              <b>{count("duplicate") + count("rejected")}</b>
            </li>
            <li className="rounded-lg bg-warn-soft py-2 text-warn">
              실패<br />
              <b>{count("failed")}</b>
            </li>
          </ul>

          {problems.length > 0 && (
            <ul className="flex flex-col gap-1 text-sm">
              {problems.map((it) => (
                <li key={it.key} className="rounded bg-background px-3 py-2">
                  <span className="break-all font-mono text-xs">{it.name}</span>
                  <br />
                  <span className={it.status === "failed" ? "text-warn" : "text-muted"}>
                    {it.status === "duplicate" ? "이미 올라온 파일이라 건너뜀" : it.reason}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {!busy && count("failed") > 0 && (
            <button
              type="button"
              onClick={retryFailed}
              className="inline-flex h-12 items-center justify-center rounded-lg border border-warn/40 bg-surface font-medium text-warn"
            >
              실패한 것만 다시 올리기 ({count("failed")}개)
            </button>
          )}
        </>
      )}
    </div>
  );
}
