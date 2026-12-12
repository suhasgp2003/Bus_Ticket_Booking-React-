import { act, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import api, { setUnauthorizedHandler } from "./api";
import App from "./App";

vi.mock("./api", () => ({
  default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
  setUnauthorizedHandler: vi.fn(),
}));

const signIn = () => {
  localStorage.setItem("token", "tok");
  localStorage.setItem("userId", "3");
  localStorage.setItem("username", "sam");
};

const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

const loginHeading = () => screen.findByRole("heading", { name: "Log in to GoBus" });

describe("App routing and session handling", () => {
  it("sends signed-out visitors from protected pages to login", async () => {
    renderAt("/my-bookings");
    expect(await loginHeading()).toBeInTheDocument();
  });

  it("sends signed-in users away from the register page", async () => {
    signIn();
    api.get.mockResolvedValue({ data: [] });
    renderAt("/register");
    expect(await screen.findByRole("heading", { name: "Welcome back sam" })).toBeInTheDocument();
  });

  it("signs out and explains why when the API rejects the saved token", async () => {
    signIn();
    api.get.mockResolvedValue({ data: [] });
    renderAt("/dashboard");
    await screen.findByRole("heading", { name: "Welcome back sam" });

    // The handler App registered with the API client (ignore the cleanup call with null).
    const handler = setUnauthorizedHandler.mock.calls.map(([fn]) => fn).filter(Boolean).at(-1);
    act(() => handler());

    expect(await loginHeading()).toBeInTheDocument();
    expect(screen.getByText("Your session has ended. Please log in again.")).toBeInTheDocument();
    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("userId")).toBeNull();
  });
});
