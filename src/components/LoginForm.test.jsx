import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import api from "../api";
import LoginForm from "./LoginForm";

vi.mock("../api", () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

const renderLogin = () => {
  const onLogin = vi.fn();
  render(
    <MemoryRouter>
      <LoginForm onLogin={onLogin} />
    </MemoryRouter>,
  );
  return { onLogin, user: userEvent.setup() };
};

const submitCredentials = async (user) => {
  await user.type(screen.getByLabelText("Username"), "sam");
  await user.type(screen.getByLabelText("Password"), "secret-pass");
  await user.click(screen.getByRole("button", { name: /log in to your account/i }));
};

describe("LoginForm", () => {
  it("logs in and hands token, user id and username to the app", async () => {
    api.post.mockResolvedValue({ data: { token: "tok", user_id: 7 } });
    const { onLogin, user } = renderLogin();

    await submitCredentials(user);

    expect(api.post).toHaveBeenCalledWith("/login/", { username: "sam", password: "secret-pass" });
    expect(onLogin).toHaveBeenCalledWith("tok", 7, "sam");
  });

  it.each([
    ["wrong password", { response: { status: 401 } }, "Incorrect username or password."],
    ["too many attempts", { response: { status: 429 } }, "Too many login attempts. Please wait a minute and try again."],
    ["server unreachable", new Error("Network Error"), "Can't reach the server right now. Please try again in a moment."],
    ["other server error", { response: { status: 500 } }, "Login failed. Please try again."],
  ])("explains a failed login: %s", async (_label, error, message) => {
    api.post.mockRejectedValue(error);
    const { onLogin, user } = renderLogin();

    await submitCredentials(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(onLogin).not.toHaveBeenCalled();
  });
});
