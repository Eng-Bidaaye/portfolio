// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Header } from "./Layout";

function renderHeader() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <Header />
        <Link to="/somewhere-else">elsewhere</Link>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("mobile menu", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}", { status: 503, headers: { "content-type": "application/json" } })),
    );
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("renders outside the header", () => {
    // The header uses backdrop-filter, which traps position:fixed children inside its 64px height.
    renderHeader();
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    const dialog = screen.getByRole("dialog", { name: "Menu" });
    expect(dialog.closest("header")).toBeNull();
    expect(dialog.parentElement).toBe(document.body);
  });

  it("closes when the visitor navigates to another page", async () => {
    renderHeader();
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    expect(screen.getByRole("dialog", { name: "Menu" })).toBeTruthy();
    fireEvent.click(screen.getByText("elsewhere"));
    expect(screen.queryByRole("dialog", { name: "Menu" })).toBeNull();
  });

  it("locks page scrolling only while open", () => {
    renderHeader();
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    expect(document.body.style.overflow).toBe("hidden");
    fireEvent.keyDown(screen.getByRole("dialog", { name: "Menu" }), { key: "Escape" });
    expect(document.body.style.overflow).toBe("");
  });
});
