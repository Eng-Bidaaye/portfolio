// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { Link, MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Header } from "./Layout";

function renderHeader(items?: { label: string; href: string }[]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (items) client.setQueryData(["site"], { nav: { header: items } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Header />
        <Link to="/somewhere-else">elsewhere</Link>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

it("puts primary links first and groups secondary links under More", () => {
  try {
    renderHeader([
      { label: "Experience", href: "/experience" },
      { label: "Contact", href: "/contact" },
      { label: "Projects", href: "/projects" },
      { label: "About", href: "/about" },
    ]);
    const nav = screen.getByRole("navigation", { name: "Main" });
    const details = within(nav).getByText("More").closest("details")!;
    const primary = Array.from(nav.children).filter((child) => child.tagName === "A");
    expect(primary.map((link) => link.textContent)).toEqual(["About", "Projects", "Contact"]);
    expect(within(details).getByText("Experience")).toBeTruthy();
    details.open = true;
    const summary = within(details).getByText("More");
    fireEvent.keyDown(summary, { key: "Escape" });
    expect(details.open).toBe(false);
    expect(document.activeElement).toBe(summary);
  } finally {
    cleanup();
  }
});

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
