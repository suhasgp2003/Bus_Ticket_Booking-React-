import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import api from "../api";
import RegisterForm from "./RegisterForm";

vi.mock("../api", () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

const SUCCESS = "Account created successfully. Please check your email for confirmation.";

const renderRegister = () => {
  const onRegister = vi.fn();
  const notify = vi.fn();
  render(
    <MemoryRouter>
      <RegisterForm onRegister={onRegister} notify={notify} />
    </MemoryRouter>,
  );
  return { onRegister, notify, user: userEvent.setup() };
};

const fillAndSubmit = async (user) => {
  await user.type(screen.getByLabelText("Username"), "newuser");
  await user.type(screen.getByLabelText("Email address"), "new@example.com");
  await user.type(screen.getByLabelText("Password"), "Xy!83jdkq-strong");
  await user.click(screen.getByRole("button", { name: /create my account/i }));
};

describe("RegisterForm", () => {
  it("signs the new user straight in", async () => {
    api.post.mockResolvedValue({ data: { token: "tok", user_id: 3 } });
    const { onRegister, notify, user } = renderRegister();

    await fillAndSubmit(user);

    expect(api.post).toHaveBeenCalledWith("/register/", {
      username: "newuser", email: "new@example.com", password: "Xy!83jdkq-strong",
    });
    expect(notify).toHaveBeenCalledWith(SUCCESS);
    expect(onRegister).toHaveBeenCalledWith("tok", 3, "newuser");
  });

  it("shows the success message if the server does not return a user id", async () => {
    api.post.mockResolvedValue({ data: { token: "tok" } });
    const { onRegister, user } = renderRegister();

    await fillAndSubmit(user);

    expect(await screen.findByRole("status")).toHaveTextContent(SUCCESS);
    expect(onRegister).not.toHaveBeenCalled();
  });

  it("shows the server's validation message", async () => {
    api.post.mockRejectedValue({
      response: { status: 400, data: { password: ["This password is too common."] } },
    });
    const { onRegister, user } = renderRegister();

    await fillAndSubmit(user);

    expect(await screen.findByRole("alert")).toHaveTextContent("This password is too common.");
    expect(onRegister).not.toHaveBeenCalled();
  });

  it("disables the form while the request is in flight", async () => {
    let finish;
    api.post.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    const { user } = renderRegister();

    await fillAndSubmit(user);

    const button = screen.getByRole("button", { name: /creating your account/i });
    expect(button).toBeDisabled();
    await user.click(button);
    expect(api.post).toHaveBeenCalledTimes(1);
    finish({ data: { token: "tok", user_id: 3 } });
  });
});
