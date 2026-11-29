"use client";
// 旅ノートを、この端末に残す(新しいキー tabioshi.notes。これまでのキーには手を付けない)。サーバーには送らない。
import { createLocalStore } from "./local-store";
import { EMPTY_NOTES, normalizeNotes, type NotesStore } from "./notes";

export const NOTES_KEY = "tabioshi.notes";
export const useNotes = createLocalStore<NotesStore>(NOTES_KEY, EMPTY_NOTES, normalizeNotes);
