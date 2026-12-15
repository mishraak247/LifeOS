import { useRef, useState } from "react";
import type { JSONContent } from "@tiptap/core";
import { z } from "zod";
import { usePlanner } from "../../app/planner";
import { checkPhotos, unpack } from "../../db/assets";
import { checkDocument } from "../../db/document";
import { blank, maxBytes } from "../../db/schema";
import { makeNote } from "./templates";

const recoveryFile = z.strictObject({
  format: z.enum([
    "LifeOS emergency note recovery",
    "LifeOS emergency note recovery (partial images)",
    "LifeOS emergency note recovery (document only)",
  ]),
  version: z.literal(1),
  noteId: z.uuid(),
  doc: z.custom<JSONContent>((value) => !!value && typeof value === "object"),
  assets: z.array(z.strictObject({ id: z.uuid(), data: z.string() })).max(5000).optional(),
  missingAssets: z
    .array(
      z.strictObject({
        id: z.uuid(),
        reason: z.enum(["encoding failed", "unavailable"]),
      }),
    )
    .max(5000)
    .optional(),
  imageManifestUnavailable: z.literal(true).optional(),
});

async function readCopy(file: File) {
  if (file.size > maxBytes) throw Error();
  const input = recoveryFile.parse(
    JSON.parse(await file.text(), (key, value) => {
      if (["__proto__", "constructor", "prototype"].includes(key))
        throw Error();
      return value;
    }),
  );
  // Early emergency exports omitted the asset manifest only when exporting
  // document-only recovery. Keep that specific historical shape readable.
  const legacyDocumentOnly =
    input.format === "LifeOS emergency note recovery (document only)" &&
    input.assets === undefined &&
    input.missingAssets === undefined &&
    input.imageManifestUnavailable === undefined;
  if (input.assets === undefined && !legacyDocumentOnly) throw Error();
  const needed = new Set(checkDocument(input.doc).images);
  const copies = new Map<string, string>();
  const assets = (input.assets ?? []).map(({ id, data }) => {
    if (!needed.delete(id)) throw Error();
    const asset = unpack(crypto.randomUUID(), data);
    copies.set(id, asset.id);
    return asset;
  });
  await checkPhotos({ ...blank(), assets });
  if (!input.imageManifestUnavailable && !legacyDocumentOnly) {
    const missing = new Set(input.missingAssets?.map((entry) => entry.id));
    if (
      missing.size !== needed.size ||
      [...needed].some((id) => !missing.has(id))
    )
      throw Error();
  }
  function rewrite(node: JSONContent): JSONContent {
    if (node.type === "image") {
      const id = copies.get(node.attrs?.src);
      if (!id)
        return {
          type: "paragraph",
          content: [
            { type: "text", text: "[Missing image: " + node.attrs?.src + "]" },
          ],
        };
      return { ...node, attrs: { ...node.attrs, src: id } };
    }
    return node.content
      ? { ...node, content: node.content.map(rewrite) }
      : node;
  }
  const note = makeNote("Blank note");
  note.title = "Recovered note";
  note.doc = rewrite(input.doc);
  checkDocument(note.doc);
  return { note, assets, missing: needed.size };
}

export function EmergencyImport({
  onSaved,
}: {
  onSaved: (id: string) => void;
}) {
  const { write } = usePlanner();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function recover(file: File) {
    setBusy(true);
    setMessage("Checking recovery file…");
    try {
      const { note, assets, missing } = await readCopy(file);
      if (
        missing &&
        !confirm(
          missing +
            " missing image(s) will appear as labeled placeholders. Save as a new note?",
        )
      ) {
        setMessage("Import canceled.");
        return;
      }
      const saved = await write((draft) => {
        draft.notes.push(note);
        draft.assets.push(...assets);
      });
      if (saved) onSaved(note.id);
      setMessage(
        saved
          ? "Saved a new recovery copy."
          : "Could not save the copy. Keep the recovery file.",
      );
    } catch {
      setMessage(
        "Choose a valid LifeOS emergency note JSON file up to 100 MiB.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        className="button"
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        Recover from file
      </button>
      <input
        hidden
        ref={input}
        type="file"
        accept=".json"
        aria-label="Emergency note file"
        disabled={busy}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void recover(file);
        }}
      />
      {message && <small role="status">{message}</small>}
    </>
  );
}
