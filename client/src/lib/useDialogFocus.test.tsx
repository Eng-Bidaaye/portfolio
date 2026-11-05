// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useEffect, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useDialogFocus } from "./useDialogFocus";

afterEach(cleanup);

function Dialog({ onEscape, children }: { onEscape?: () => void; children?: React.ReactNode }) {
  const ref = useDialogFocus<HTMLDivElement>(onEscape);
  return (
    <div ref={ref} role="dialog">
      <button>first</button>
      <button data-autofocus>preferred</button>
      <button tabIndex={-1}>backdrop</button>
      <button>last</button>
      {children}
    </div>
  );
}

function Opener() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>open</button>
      {open && <Dialog onEscape={() => setOpen(false)} />}
    </>
  );
}

describe("useDialogFocus", () => {
  it("focuses the data-autofocus element when the dialog opens", () => {
    render(<Dialog />);
    expect(document.activeElement).toBe(screen.getByText("preferred"));
  });

  it("wraps Tab inside the dialog in both directions and skips tabindex=-1", () => {
    render(<Dialog />);
    screen.getByText("last").focus();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Tab" });
    expect(document.activeElement).toBe(screen.getByText("first"));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(screen.getByText("last"));
  });

  it("returns focus to the opener when the dialog closes", () => {
    render(<Opener />);
    const opener = screen.getByText("open");
    opener.focus();
    fireEvent.click(opener);
    expect(document.activeElement).toBe(screen.getByText("preferred"));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("Escape in a nested dialog closes only that dialog", () => {
    // The media picker sits inside the editor, which listens for Escape on the document.
    const outer = vi.fn();
    const inner = vi.fn();
    function Outer() {
      useEffect(() => {
        const k = (e: KeyboardEvent) => e.key === "Escape" && outer();
        document.addEventListener("keydown", k);
        return () => document.removeEventListener("keydown", k);
      }, []);
      return <Dialog onEscape={inner} />;
    }
    render(<Outer />);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(inner).toHaveBeenCalledOnce();
    expect(outer).not.toHaveBeenCalled();
  });
});
