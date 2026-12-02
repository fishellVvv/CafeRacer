import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import App from "../../../../app/App/App.jsx";
import { anonymousSession, replaceSession, sessionKey } from "../../../auth/session.js";
import { profileKey } from "../profile.js";
import { changePassword, validatePasswordChange } from "./password-change.js";

const user = { id: "25", name: "Eva 李", administrativeRole: null, managedEstablishmentId: null };
const authenticated = { authenticated: true, user };
const profile = { id: user.id, name: user.name, lastName: "Muñoz", phone: "+34 (000) 123-456", email: "person@example.test" };
const currentPassword = "  contraseña ficticia 🔑  ", newPassword = "  nueva contraseña e\u0301 🔒  ", token = "x".repeat(43);
let client;
beforeEach(() => { client = new QueryClient(); client.setQueryData(["activities", "list", "all"], { items: [] }); window.history.replaceState(null, "", "/cuenta/perfil"); });
afterEach(() => { client.clear(); window.history.replaceState(null, "", "/"); });
function page() {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json(authenticated)).mockResolvedValueOnce(Response.json(profile));
  vi.stubGlobal("fetch", fetch);
  const view = render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>);
  return { fetch, view };
}
const problem = (status, errors = []) => Response.json({ status, title: currentPassword, detail: newPassword, errors },
  { status, headers: { "Content-Type": "application/problem+json" } });
async function fill(values = { currentPassword, newPassword }) {
  await userEvent.setup().click(await screen.findByRole("button", { name: "Cambiar contraseña", exact: true }));
  fireEvent.change(screen.getByLabelText("Contraseña actual"), { target: { value: values.currentPassword } });
  fireEvent.change(screen.getByLabelText("Contraseña nueva"), { target: { value: values.newPassword } });
}
const submit = () => fireEvent.submit(screen.getByRole("form", { name: "Cambiar contraseña" }));
function noSecrets() {
  for (const secret of [currentPassword, newPassword]) {
    expect(document.body.textContent).not.toContain(secret);
    expect(JSON.stringify(client.getQueryCache().getAll().map(q => q.state.data))).not.toContain(secret);
    expect(JSON.stringify(window.history.state)).not.toContain(secret);
    expect(window.location.href).not.toContain(encodeURIComponent(secret));
  }
  expect(client.getMutationCache().getAll()).toHaveLength(0);
}

describe("IF-14 password change with controlled HTTP", () => {
  it("keeps all three procedures mutually exclusive and restores keyboard focus on cancel", async () => {
    const { fetch } = page(); await fill();
    expect(screen.getByRole("button", { name: "Editar perfil" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cambiar correo electrónico" })).toBeDisabled();
    expect(screen.getByRole("form").querySelectorAll("input")).toHaveLength(2);
    expect(screen.getByLabelText("Contraseña actual")).toHaveAttribute("autocomplete", "current-password");
    expect(screen.getByLabelText("Contraseña nueva")).toHaveAttribute("autocomplete", "new-password");
    expect(screen.getByText(/se cerrarán todas tus sesiones/u)).toBeVisible();
    await userEvent.setup().click(screen.getByRole("button", { name: "Cerrar ventana" }));
    expect(screen.getByRole("button", { name: "Cambiar contraseña" })).toHaveFocus();
    await userEvent.setup().click(screen.getByRole("button", { name: "Cambiar correo electrónico" }));
    expect(screen.getByRole("button", { name: "Cambiar contraseña" })).toBeDisabled();
    await userEvent.setup().click(screen.getByRole("button", { name: "Cerrar ventana" }));
    await userEvent.setup().click(screen.getByRole("button", { name: "Editar perfil" }));
    expect(screen.getByRole("button", { name: "Cambiar contraseña" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cambiar correo electrónico" })).toBeDisabled();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it.each(["currentPassword", "newPassword"])("validates %s locally, focuses its error and clears both password fields", async field => {
    const { fetch } = page(); await fill({ currentPassword, newPassword, [field]: "short" }); submit();
    await screen.findByRole("alert"); const input = screen.getByLabelText(field === "currentPassword" ? "Contraseña actual" : "Contraseña nueva");
    expect(input).toHaveFocus(); expect(input).toHaveAttribute("aria-invalid", "true"); expect(input).toHaveAccessibleDescription(/15 y 128/u);
    expect(screen.getByLabelText("Contraseña actual")).toHaveValue(""); expect(screen.getByLabelText("Contraseña nueva")).toHaveValue("");
    expect(fetch).toHaveBeenCalledTimes(2); noSecrets();
  });

  it.each(["x".repeat(15), "🔑".repeat(128), " e\u0301 contraseña\0ficticia "])("preserves Unicode, spaces and documented boundaries without extra requirements", value => {
    expect(validatePasswordChange({ currentPassword, newPassword: value })).toEqual({});
    expect(validatePasswordChange({ currentPassword, newPassword: "x".repeat(129) })).toHaveProperty("newPassword");
  });

  it("accepts 204 without reading JSON, prevents duplicate POSTs and clears private data before the login notice", async () => {
    const { fetch } = page(), storage = vi.spyOn(Storage.prototype, "setItem");
    const response = new Response(null, { status: 204 }), json = vi.spyOn(response, "json");
    fetch.mockResolvedValueOnce(Response.json({ csrfToken: token })).mockResolvedValueOnce(response);
    client.setQueryData(["private", "cached"], "old-private-marker"); client.setQueryData(["establishments", "list"], { items: [] });
    let resolveLate, signal;
    const late = client.fetchQuery({ queryKey: ["private", "pending"], meta: { private: true }, queryFn: context => {
      signal = context.signal; return new Promise(resolve => { resolveLate = resolve; });
    } }).catch(() => undefined);
    await fill(); submit(); submit();
    const notice = await screen.findByText(/La contraseña se ha actualizado/u); expect(notice).toBeVisible(); await waitFor(() => expect(screen.getByRole("button", { name: "Cerrar inicio de sesión" })).toHaveFocus());
    expect(window.location.pathname).toBe("/iniciar-sesion"); expect(screen.getByRole("form", { name: "Inicio de sesión" })).toBeVisible();
    expect(json).not.toHaveBeenCalled(); expect(fetch).toHaveBeenCalledTimes(4);
    expect(JSON.parse(fetch.mock.calls[3][1].body)).toEqual({ currentPassword, newPassword });
    expect(fetch.mock.calls[3][1]).toMatchObject({ method: "POST", cache: "no-store", credentials: "same-origin", headers: { "X-CSRF-Token": token } });
    expect(client.getQueryData(sessionKey)).toEqual(anonymousSession); expect(client.getQueryData(profileKey(user.id))).toBeUndefined();
    expect(signal.aborted).toBe(true); await act(async () => { resolveLate("late-private-marker"); await late; });
    expect(client.getQueryData(["private", "pending"])).toBeUndefined(); expect(client.getQueryData(["private", "cached"])).toBeUndefined();
    expect(client.getQueryData(["establishments", "list"])).toEqual({ items: [] }); expect(storage).not.toHaveBeenCalled(); noSecrets();
  });

  it.each(["csrf", "post"])("handles 403 at %s without attributing it to one cause or automatically retrying", async stage => {
    const { fetch } = page(); if (stage === "post") fetch.mockResolvedValueOnce(Response.json({ csrfToken: token }));
    fetch.mockResolvedValueOnce(problem(403)); await fill(); submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("Comprueba la contraseña actual y la sesión");
    expect(screen.queryByText(/contraseña actual no es correcta/u)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Contraseña actual")).toHaveValue(""); expect(screen.getByLabelText("Contraseña nueva")).toHaveValue("");
    expect(client.getQueryData(sessionKey)).toEqual(authenticated); expect(fetch).toHaveBeenCalledTimes(stage === "post" ? 4 : 3); noSecrets();
  });

  it("maps safe 422 issues, preserves no passwords and gets new CSRF only for a deliberate resubmission", async () => {
    const { fetch } = page(); fetch.mockResolvedValueOnce(Response.json({ csrfToken: token })).mockResolvedValueOnce(problem(422,
      [{ source: "body", field: "/newPassword", code: "too_short", detail: newPassword }]))
      .mockResolvedValueOnce(Response.json({ csrfToken: "y".repeat(43) })).mockResolvedValueOnce(new Response(null, { status: 204 }));
    await fill(); submit(); await screen.findByRole("alert"); expect(screen.getByLabelText("Contraseña nueva")).toHaveFocus(); noSecrets();
    fireEvent.change(screen.getByLabelText("Contraseña actual"), { target: { value: currentPassword } });
    fireEvent.change(screen.getByLabelText("Contraseña nueva"), { target: { value: newPassword } }); submit();
    await screen.findByRole("form", { name: "Inicio de sesión" }); expect(fetch.mock.calls[5][1].headers["X-CSRF-Token"]).toBe("y".repeat(43));
  });

  it("401 clears private context and requests authentication without reporting a successful change", async () => {
    const { fetch } = page(); fetch.mockResolvedValueOnce(Response.json({ csrfToken: token })).mockResolvedValueOnce(problem(401));
    await fill(); submit(); await screen.findByRole("form", { name: "Inicio de sesión" });
    expect(screen.getByRole("alert")).toHaveTextContent("La sesión ya no está activa");
    expect(screen.queryByText(/La contraseña se ha actualizado/u)).not.toBeInTheDocument();
    expect(client.getQueryData(profileKey(user.id))).toBeUndefined(); expect(client.getQueryData(sessionKey)).toEqual(anonymousSession); noSecrets();
  });

  it.each(["network", "500", "200", "malformed", "abort"])("keeps %s uncertain and permits an explicit GET without any POST replay", async fault => {
    const { fetch } = page(); fetch.mockResolvedValueOnce(Response.json({ csrfToken: token }));
    if (fault === "network") fetch.mockRejectedValueOnce(new TypeError("offline"));
    else if (fault === "abort") fetch.mockRejectedValueOnce(new DOMException("offline", "AbortError"));
    else if (fault === "500") fetch.mockResolvedValueOnce(problem(500));
    else fetch.mockResolvedValueOnce(fault === "200" ? Response.json({}) : new Response("not-json", { status: 200 }));
    await fill(); submit(); await screen.findByText(/No se ha podido confirmar el cambio de contraseña/u);
    expect(client.getQueryData(sessionKey)).toBeNull(); expect(client.getQueryData(profileKey(user.id))).toBeUndefined();
    expect(fetch).toHaveBeenCalledTimes(4); expect(screen.queryByRole("form")).not.toBeInTheDocument();
    fetch.mockResolvedValueOnce(Response.json(anonymousSession));
    await userEvent.setup().click(await screen.findByRole("button", { name: "Comprobar sesión", exact: true }));
    await screen.findByRole("form", { name: "Inicio de sesión" });
    expect(fetch.mock.calls[4][0]).toBe("/api/v1/auth/session"); expect(fetch.mock.calls.filter(([, options]) => options.method === "POST")).toHaveLength(1);
    expect(screen.queryByText(/La contraseña se ha actualizado/u)).not.toBeInTheDocument(); noSecrets();
  });

  it("an active recovery GET does not claim that password state is known; it permits returning to the real profile", async () => {
    const { fetch } = page(); fetch.mockResolvedValueOnce(Response.json({ csrfToken: token })).mockRejectedValueOnce(new TypeError("offline"));
    await fill(); submit(); await screen.findByText(/No se ha podido confirmar el cambio de contraseña/u);
    fetch.mockResolvedValueOnce(Response.json(authenticated));
    await userEvent.setup().click(screen.getByRole("button", { name: "Comprobar sesión", exact: true }));
    expect(await screen.findByText(/Esta consulta no confirma si la contraseña cambió/u)).toBeVisible();
    expect(screen.getByRole("link", { name: "Volver a mi perfil" })).toHaveAttribute("href", "/cuenta/perfil");
    expect(window.location.pathname).toBe("/iniciar-sesion"); noSecrets();
  });

  it("a failed recovery GET keeps credentials disabled and makes no further mutation", async () => {
    const { fetch } = page(); fetch.mockResolvedValueOnce(Response.json({ csrfToken: token })).mockRejectedValueOnce(new TypeError("offline"));
    await fill(); submit(); await screen.findByText(/No se ha podido confirmar el cambio/u); fetch.mockRejectedValueOnce(new TypeError("offline"));
    await userEvent.setup().click(screen.getByRole("button", { name: "Comprobar sesión", exact: true }));
    expect(await screen.findByText(/No se ha podido comprobar la sesión\. Revisa la conexión/u)).toBeVisible();
    expect(screen.queryByRole("form")).not.toBeInTheDocument(); expect(fetch.mock.calls.filter(([, options]) => options.method === "POST")).toHaveLength(1);
  });

  it("does not POST when obtaining CSRF fails and clears both fields", async () => {
    const { fetch } = page(); fetch.mockRejectedValueOnce(new TypeError("offline")); await fill(); submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("preparar el cambio");
    expect(screen.getByLabelText("Contraseña actual")).toHaveValue(""); expect(screen.getByLabelText("Contraseña nueva")).toHaveValue("");
    expect(fetch).toHaveBeenCalledTimes(3); noSecrets();
  });

  it.each(["csrf", "post"])("a late %s response does not invalidate another identity or navigate it to a stale confirmation", async stage => {
    let resolveLate;
    const { fetch } = page(); if (stage === "post") fetch.mockResolvedValueOnce(Response.json({ csrfToken: token }));
    fetch.mockImplementationOnce(() => new Promise(resolve => { resolveLate = resolve; })); await fill(); submit();
    await waitFor(() => expect(resolveLate).toBeTypeOf("function"));
    const next = { authenticated: true, user: { ...user, id: "26", name: "Otro titular" } };
    await act(async () => { await replaceSession(client, next); }); client.setQueryData(["private", "26"], "new-private-marker");
    await act(async () => { resolveLate(stage === "post" ? new Response(null, { status: 204 }) : Response.json({ csrfToken: token })); });
    expect(client.getQueryData(sessionKey)).toEqual(next); expect(client.getQueryData(["private", "26"])).toBe("new-private-marker");
    expect(window.location.pathname).toBe("/cuenta/perfil"); expect(screen.queryByText(/La contraseña se ha actualizado/u)).not.toBeInTheDocument();
    expect(fetch.mock.calls.filter(([, options]) => options.method === "POST")).toHaveLength(stage === "post" ? 1 : 0);
  });

  it("unmounting an uncertain request cleans the old context and ignores a later 204", async () => {
    let resolveLate;
    const { fetch, view } = page(); fetch.mockResolvedValueOnce(Response.json({ csrfToken: token }))
      .mockImplementationOnce(() => new Promise(resolve => { resolveLate = resolve; }));
    client.setQueryData(["private", "cached"], "old-private-marker"); await fill(); submit();
    await waitFor(() => expect(resolveLate).toBeTypeOf("function")); view.unmount();
    await waitFor(() => expect(client.getQueryData(sessionKey) ?? null).toBeNull());
    await act(async () => { resolveLate(new Response(null, { status: 204 })); });
    expect(client.getQueryData(["private", "cached"])).toBeUndefined(); expect(client.getQueryData(sessionKey) ?? null).toBeNull();
  });

  it("the transport does not retain or return credentials after 204", async () => {
    const json = vi.fn(); vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 204, headers: new Headers(), json }));
    expect(await changePassword({ currentPassword, newPassword }, { csrfToken: token })).toBeUndefined(); expect(json).not.toHaveBeenCalled();
  });
});
