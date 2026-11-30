"use client";
import { useRef } from "react";

/** Isolate one receipt or prescription from the rest of a shared clinical screen. */
export function PrintSlip({
  title,
  lines,
}: {
  title: string;
  lines: string[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()}>
        {title}
      </button>
      <dialog ref={dialog} className="slip">
        <h2>Visión OptiGold</h2>
        <h3>{title}</h3>
        {lines.map((line, i) => (
          <p key={i}>{line}</p>
        ))}
        <footer>
          <button onClick={() => window.print()}>Imprimir</button>{" "}
          <button onClick={() => dialog.current?.close()}>Cerrar</button>
        </footer>
      </dialog>
    </>
  );
}
