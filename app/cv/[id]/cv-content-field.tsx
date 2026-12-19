"use client";

import { useRef, useState } from "react";
import { CopyButton } from "../../copy-button";

export function CvContentField({ content }: { content: string }) {
  const textarea = useRef<HTMLTextAreaElement>(null);
  const [hasContent, setHasContent] = useState(Boolean(content));
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  return (
    <div>
      <label htmlFor="cv-content" className="field-label">
        Contenu LaTeX
      </label>
      <div className="relative mt-1.5">
        <textarea
          ref={textarea}
          id="cv-content"
          name="content"
          rows={22}
          defaultValue={content}
          onChange={(event) => setHasContent(Boolean(event.target.value))}
          className="font-mono text-xs pr-13"
        />
        <CopyButton
          label="Copier le contenu LaTeX"
          disabled={!hasContent}
          copy={async () => {
            if (!textarea.current) throw new Error("Le contenu LaTeX est indisponible.");
            await navigator.clipboard.writeText(textarea.current.value);
          }}
          onStart={() => {
            setMessage("");
            setError("");
          }}
          onSuccess={() => setMessage("Contenu LaTeX copié.")}
          onError={() => setError("Copie impossible dans ce navigateur.")}
        />
      </div>
      {message && (
        <p role="status" className="ok mt-3">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="err mt-3">
          {error}
        </p>
      )}
    </div>
  );
}
