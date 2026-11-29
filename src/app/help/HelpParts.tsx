"use client";
import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { track } from "@/lib/track";

/** 困りごと案内を開いたことだけを数える(どの状況を見たかは送らない) */
export function HelpOpened() {
  useEffect(() => track("help_open"), []);
  return null;
}

/** 文例をコピーする(宿に見せる・メッセージに貼る) */
export function CopyPhrase({ text, topic }: { text: string; topic: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          track("help_out", { topic, kind: "copy_phrase" });
          setTimeout(() => setCopied(false), 2000);
        } catch {
          setCopied(false);
        }
      }}
      className="btn btn-sub"
    >
      <Icon name={copied ? "check" : "copy"} className="h-4 w-4" />
      {copied ? "コピーしました" : "文例をコピー"}
    </button>
  );
}
