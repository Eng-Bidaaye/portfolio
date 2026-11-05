// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useSearchParams } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDebouncedParam } from "./Projects";

function Harness() {
  const [value, setValue] = useDebouncedParam("search", 300);
  const [params, setParams] = useSearchParams();
  return (
    <>
      <input aria-label="search" value={value} onChange={(e) => setValue(e.target.value)} />
      <output>{params.toString()}</output>
      <button onClick={() => setParams({}, { replace: true })}>clear</button>
      <button
        onClick={() => {
          const next = new URLSearchParams(params);
          next.set("category", "AI");
          setParams(next, { replace: true });
        }}
      >
        category
      </button>
    </>
  );
}

const url = () => screen.getByRole("status").textContent;
const input = () => screen.getByLabelText("search") as HTMLInputElement;
const type = (v: string) => fireEvent.change(input(), { target: { value: v } });
const wait = () => act(() => vi.advanceTimersByTimeAsync(350));

describe("useDebouncedParam", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("writes the value to the URL after the delay", async () => {
    render(
      <MemoryRouter>
        <Harness />
      </MemoryRouter>,
    );
    type("dhis2");
    expect(url()).toBe("");
    await wait();
    expect(url()).toBe("search=dhis2");
  });

  it("clears the input when the URL is cleared elsewhere", async () => {
    render(
      <MemoryRouter initialEntries={["/?search=python"]}>
        <Harness />
      </MemoryRouter>,
    );
    expect(input().value).toBe("python");
    fireEvent.click(screen.getByText("clear"));
    await wait();
    expect(input().value).toBe("");
    expect(url()).toBe("");
  });

  it("keeps a filter chosen while a search is still waiting to be written", async () => {
    render(
      <MemoryRouter>
        <Harness />
      </MemoryRouter>,
    );
    type("dhis2");
    fireEvent.click(screen.getByText("category"));
    await wait();
    expect(url()).toContain("category=AI");
    expect(url()).toContain("search=dhis2");
  });
});
