import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import App from "../../../../app/App/App.jsx";
import { anonymousSession, replaceSession, sessionKey } from "../../../auth/session.js";
import { profileKey } from "../profile.js";

const user = { id: "25", name: "Eva 李", administrativeRole: null, managedEstablishmentId: null };
const authenticated = { authenticated: true, user };
const profile = { id: user.id, name: user.name, lastName: "Muñoz", phone: "+34 (000) 123-456", email: "old@example.test" };
const password = "  contraseña ficticia 🔑  ", newEmail = " New.Email+Tag@example.test ", token = "x".repeat(43);
const changed = () => Response.json({ ...profile, email: newEmail.trim() });
let client;
beforeEach(() => { client = new QueryClient(); client.setQueryData(["activities", "list", "all"], { items: [] }); window.history.replaceState(null, "", "/cuenta/perfil"); });
afterEach(() => { client.clear(); window.history.replaceState(null, "", "/"); });
function page() {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json(authenticated)).mockResolvedValueOnce(Response.json(profile));
  vi.stubGlobal("fetch", fetch);
  const view = render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>);
  return { fetch, view };
}
const problem = (status, errors = []) => Response.json({ status, title: password, detail: "private-marker", errors },
  { status, headers: { "Content-Type": "application/problem+json" } });
async function fill(overrides = {}) {
  await userEvent.setup().click(await screen.findByRole("button", { name: "Cambiar correo electrónico", exact: true }));
  fireEvent.change(screen.getByLabelText("Nuevo correo electrónico"), { target: { value: overrides.newEmail ?? newEmail } });
  fireEvent.change(screen.getByLabelText("Contraseña actual"), { target: { value: overrides.currentPassword ?? password } });
}
const submit = () => fireEvent.submit(screen.getByRole("form", { name: "Cambiar correo electrónico" }));
const assertNoSecrets = () => {
  expect(document.body.textContent).not.toContain(password); expect(document.body.textContent).not.toContain("private-marker");
  expect(JSON.stringify(client.getQueryCache().getAll().map(query => query.state.data))).not.toContain(password);
  expect(JSON.stringify(window.history.state)).not.toContain(password);
  expect(client.getMutationCache().getAll()).toHaveLength(0);
};

describe("IF-14 email change with controlled HTTP", () => {
  it("keeps contact editing separate and restores focus after cancellation", async () => {
    const { fetch } = page(); await fill();
    expect(screen.getByText(profile.email)).toBeVisible(); expect(screen.getByRole("button", { name: "Editar perfil" })).toBeDisabled();
    expect(screen.queryByRole("form", { name: "Editar perfil" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Contraseña actual")).toHaveAttribute("type", "password");
    expect(screen.getByLabelText("Contraseña actual")).toHaveAttribute("autocomplete", "current-password");
    await userEvent.setup().click(screen.getByRole("button", { name: "Cerrar ventana" }));
    expect(screen.getByRole("button", { name: "Cambiar correo electrónico" })).toHaveFocus();
    expect(screen.getByRole("button", { name: "Editar perfil" })).toBeEnabled(); expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("validates before CSRF, associates messages and clears the submitted password even on local rejection", async () => {
    const { fetch } = page(); await fill({ newEmail: "wrong", currentPassword: "short" }); submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("Revisa los campos");
    expect(screen.getByLabelText("Nuevo correo electrónico")).toHaveFocus();
    expect(screen.getByLabelText("Nuevo correo electrónico")).toHaveAccessibleDescription(/correo electrónico válido/u);
    expect(screen.getByLabelText("Contraseña actual")).toHaveValue(""); expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("acknowledges a valid 200, cancels private data, redirects with a non-private notice and does not persist secrets", async () => {
    const { fetch } = page(); fetch.mockResolvedValueOnce(Response.json({ csrfToken: token })).mockImplementationOnce(async () => changed());
    const storage = vi.spyOn(Storage.prototype, "setItem"); let resolveLate, signal;
    client.setQueryData(["establishments", "list"], { items: [] });
    const privateRequest = client.fetchQuery({ queryKey: ["private", "pending"], meta: { private: true }, queryFn: context => {
      signal = context.signal; return new Promise(resolve => { resolveLate = resolve; });
    } }).catch(() => undefined);
    await fill(); submit(); submit();
    const notice = await screen.findByText(/El correo electrónico se ha actualizado/u);
    expect(notice).toBeVisible(); await waitFor(() => expect(screen.getByRole("button", { name: "Cerrar inicio de sesión" })).toHaveFocus());
    expect(window.location.pathname).toBe("/iniciar-sesion"); expect(screen.getByRole("form", { name: "Inicio de sesión" })).toBeVisible();
    expect(client.getQueryData(sessionKey)).toEqual(anonymousSession); expect(client.getQueryData(profileKey(user.id))).toBeUndefined();
    expect(signal.aborted).toBe(true); await act(async () => { resolveLate("old-private-marker"); await privateRequest; });
    expect(client.getQueryData(["private", "pending"])).toBeUndefined(); expect(client.getQueryData(["establishments", "list"])).toEqual({ items: [] });
    const [, options] = fetch.mock.calls[3];
    expect(options).toMatchObject({ method: "POST", cache: "no-store", credentials: "same-origin", headers: { "X-CSRF-Token": token, Accept: "application/json" } });
    expect(JSON.parse(options.body)).toEqual({ currentPassword: password, newEmail: newEmail.trim() });
    expect(fetch).toHaveBeenCalledTimes(4); expect(storage).not.toHaveBeenCalled();
    expect(JSON.stringify(window.history.state)).not.toContain(newEmail.trim()); assertNoSecrets();
  });

  it.each(["csrf", "post"])("handles an ambiguous 403 at %s without identifying its cause or retrying", async stage => {
    const { fetch } = page(); if (stage === "post") fetch.mockResolvedValueOnce(Response.json({ csrfToken: token }));
    fetch.mockResolvedValueOnce(problem(403)); await fill(); submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("Comprueba la contraseña actual y la sesión");
    expect(screen.queryByText(/contraseña actual no es correcta/u)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Contraseña actual")).toHaveValue(""); expect(client.getQueryData(sessionKey)).toEqual(authenticated);
    expect(fetch).toHaveBeenCalledTimes(stage === "post" ? 4 : 3); assertNoSecrets();
  });

  it("shows duplicate email 409, focuses its field and obtains fresh CSRF only for an explicit new submission", async () => {
    const { fetch } = page(); fetch.mockResolvedValueOnce(Response.json({ csrfToken: token })).mockResolvedValueOnce(problem(409))
      .mockResolvedValueOnce(Response.json({ csrfToken: "y".repeat(43) })).mockImplementationOnce(async () => changed());
    await fill(); submit(); await screen.findByRole("alert");
    expect(screen.getByLabelText("Nuevo correo electrónico")).toHaveFocus(); expect(screen.getByLabelText("Nuevo correo electrónico")).toHaveAccessibleDescription(/Ya existe una cuenta/u);
    expect(screen.getByLabelText("Contraseña actual")).toHaveValue(""); expect(fetch).toHaveBeenCalledTimes(4);
    fireEvent.change(screen.getByLabelText("Contraseña actual"), { target: { value: password } }); submit();
    await screen.findByRole("form", { name: "Inicio de sesión" });
    expect(fetch.mock.calls[5][1].headers["X-CSRF-Token"]).toBe("y".repeat(43)); assertNoSecrets();
  });

  it("maps 422 field issues to safe local messages and never echoes the server's details", async () => {
    const { fetch } = page(); fetch.mockResolvedValueOnce(Response.json({ csrfToken: token })).mockResolvedValueOnce(problem(422,
      [{ source: "body", field: "/currentPassword", code: "invalid_type", detail: password }]));
    await fill(); submit(); expect(await screen.findByRole("alert")).toHaveTextContent("servidor ha rechazado");
    expect(screen.getByLabelText("Contraseña actual")).toHaveFocus(); expect(screen.getByLabelText("Contraseña actual")).toHaveAccessibleDescription();
    expect(screen.getByLabelText("Contraseña actual")).toHaveValue(""); assertNoSecrets();
  });

  it("handles 401 by discarding private data and requesting login without claiming email success", async () => {
    const { fetch } = page(); fetch.mockResolvedValueOnce(Response.json({ csrfToken: token })).mockResolvedValueOnce(problem(401));
    await fill(); submit(); await screen.findByRole("form", { name: "Inicio de sesión" });
    expect(screen.getByRole("alert")).toHaveTextContent("La sesión ya no está activa");
    expect(screen.queryByText(/se ha actualizado/u)).not.toBeInTheDocument(); expect(client.getQueryData(profileKey(user.id))).toBeUndefined();
    expect(client.getQueryData(sessionKey)).toEqual(anonymousSession); assertNoSecrets();
  });

  it.each(["network", "500", "malformed", "wrong-owner", "wrong-email", "extra-field", "abort"])("keeps a %s POST uncertain, clears private data and checks only through an explicit GET", async fault => {
    const { fetch } = page(); fetch.mockResolvedValueOnce(Response.json({ csrfToken: token }));
    if (fault === "network") fetch.mockRejectedValueOnce(new TypeError("private-marker"));
    else if (fault === "abort") fetch.mockRejectedValueOnce(new DOMException("private-marker", "AbortError"));
    else if (fault === "500") fetch.mockResolvedValueOnce(problem(500));
    else fetch.mockResolvedValueOnce(Response.json(fault === "malformed" ? {} : {
      ...profile, email: fault === "wrong-email" ? profile.email : newEmail.trim(),
      ...(fault === "wrong-owner" ? { id: "26" } : {}), ...(fault === "extra-field" ? { secret: "private-marker" } : {}),
    }));
    await fill(); submit(); await waitFor(() => expect(window.location.pathname).toBe("/iniciar-sesion"));
    await waitFor(() => expect(screen.getByText(/No se ha podido confirmar el cambio de correo/u)).toBeVisible());
    expect(window.location.pathname).toBe("/iniciar-sesion"); expect(client.getQueryData(profileKey(user.id))).toBeUndefined();
    expect(client.getQueryData(sessionKey)).toBeNull(); expect(fetch).toHaveBeenCalledTimes(4);
    expect(screen.queryByRole("form")).not.toBeInTheDocument(); expect(screen.queryByText(profile.email)).not.toBeInTheDocument();
    fetch.mockResolvedValueOnce(Response.json(anonymousSession));
    await userEvent.setup().click(await screen.findByRole("button", { name: "Comprobar sesión", exact: true }));
    await screen.findByRole("form", { name: "Inicio de sesión" });
    expect(fetch.mock.calls[4][0]).toBe("/api/v1/auth/session"); expect(fetch.mock.calls.filter(([, options]) => options.method === "POST")).toHaveLength(1);
    expect(screen.queryByText(/El correo electrónico se ha actualizado/u)).not.toBeInTheDocument(); assertNoSecrets();
  });

  it("recovers an uncertain still-active session with GET and links to a fresh profile check without declaring success", async () => {
    const { fetch } = page(); fetch.mockResolvedValueOnce(Response.json({ csrfToken: token })).mockRejectedValueOnce(new TypeError("offline"));
    await fill(); submit(); await screen.findByText(/No se ha podido confirmar el cambio/u);
    fetch.mockResolvedValueOnce(Response.json(authenticated));
    await userEvent.setup().click(await screen.findByRole("button", { name: "Comprobar sesión", exact: true }));
    const link = await screen.findByRole("link", { name: "Comprobar el correo en mi perfil" });
    expect(window.location.pathname).toBe("/iniciar-sesion"); expect(screen.queryByRole("form")).not.toBeInTheDocument();
    fetch.mockResolvedValueOnce(Response.json(authenticated)).mockResolvedValueOnce(Response.json(profile));
    await userEvent.setup().click(link); expect(await screen.findByText(profile.email)).toBeVisible();
    expect(fetch.mock.calls.filter(([, options]) => options.method === "POST")).toHaveLength(1);
  });

  it("a failed recovery GET retains unknown state and offers another safe check without replay", async () => {
    const { fetch } = page(); fetch.mockResolvedValueOnce(Response.json({ csrfToken: token })).mockRejectedValueOnce(new TypeError("offline"));
    await fill(); submit(); await screen.findByText(/No se ha podido confirmar el cambio/u);
    fetch.mockRejectedValueOnce(new TypeError("offline"));
    await userEvent.setup().click(screen.getByRole("button", { name: "Comprobar sesión", exact: true }));
    expect(await screen.findByText(/No se ha podido comprobar la sesión\. Revisa la conexión/u)).toBeVisible();
    expect(screen.queryByRole("form")).not.toBeInTheDocument(); expect(fetch.mock.calls.filter(([, options]) => options.method === "POST")).toHaveLength(1);
  });

  it("never sends a POST if acquiring CSRF fails and does not retain the password", async () => {
    const { fetch } = page(); fetch.mockRejectedValueOnce(new TypeError("offline")); await fill(); submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("preparar el cambio");
    expect(screen.getByLabelText("Contraseña actual")).toHaveValue(""); expect(fetch).toHaveBeenCalledTimes(3); assertNoSecrets();
  });

  it.each(["csrf", "post"])("a late %s response cannot overwrite a new identity or navigate it to a previous session's confirmation", async stage => {
    let resolveLate;
    const { fetch } = page(); if (stage === "post") fetch.mockResolvedValueOnce(Response.json({ csrfToken: token }));
    fetch.mockImplementationOnce(() => new Promise(resolve => { resolveLate = resolve; }));
    await fill(); submit(); await waitFor(() => expect(resolveLate).toBeTypeOf("function"));
    const next = { authenticated: true, user: { ...user, id: "26", name: "Otro titular" } };
    await act(async () => { await replaceSession(client, next); });
    client.setQueryData(["private", "26"], "other-private-marker");
    await act(async () => { resolveLate(stage === "post" ? changed() : Response.json({ csrfToken: token })); });
    expect(client.getQueryData(sessionKey)).toEqual(next); expect(client.getQueryData(["private", "26"])).toBe("other-private-marker");
    expect(window.location.pathname).toBe("/cuenta/perfil"); expect(screen.queryByText(/se ha actualizado/u)).not.toBeInTheDocument();
    expect(fetch.mock.calls.filter(([, options]) => options.method === "POST")).toHaveLength(stage === "post" ? 1 : 0);
  });

  it("leaving a pending POST clears its uncertain private context and ignores a late successful response", async () => {
    let resolveLate;
    const { fetch, view } = page(); fetch.mockResolvedValueOnce(Response.json({ csrfToken: token }))
      .mockImplementationOnce(() => new Promise(resolve => { resolveLate = resolve; }));
    client.setQueryData(["private", "cached"], "old-private-marker");
    await fill(); submit(); await waitFor(() => expect(resolveLate).toBeTypeOf("function"));
    expect(screen.getByRole("button", { name: "Cerrar ventana" })).toBeDisabled();
    fireEvent(screen.getByRole("dialog", { name: "Cambiar correo electrónico" }), new Event("cancel", { cancelable: true }));
    expect(screen.getByRole("dialog", { name: "Cambiar correo electrónico" })).toBeVisible();
    view.unmount(); await waitFor(() => expect(client.getQueryData(sessionKey) ?? null).toBeNull());
    await act(async () => { resolveLate(changed()); });
    expect(client.getQueryData(profileKey(user.id))).toBeUndefined(); expect(client.getQueryData(sessionKey) ?? null).toBeNull();
    expect(client.getQueryData(["private", "cached"])).toBeUndefined();
  });
});
