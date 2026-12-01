import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import App from "../../../app/App/App.jsx";
import { sessionKey, anonymousSession, replaceSession } from "../../auth/session.js";
import { profileKey } from "./profile.js";

const user = { id: "25", name: "Eva 李", administrativeRole: null, managedEstablishmentId: null };
const authenticated = { authenticated: true, user };
const profile = { id: user.id, name: user.name, lastName: "Muñoz", phone: "+34 (000) 123-456", email: "person@example.test" };
const token = "x".repeat(43);
let client;
beforeEach(() => { client = new QueryClient(); window.history.replaceState(null, "", "/cuenta/perfil"); });
afterEach(() => { client.clear(); window.history.replaceState(null, "", "/"); });
const page = () => {
  const originalFetch = globalThis.fetch;
  vi.stubGlobal("fetch", (path, options) => path === "/api/v1/me/reservations?page=1&pageSize=100"
    ? Promise.resolve(Response.json({ items: [], pagination: { page: 1, pageSize: 100, hasNextPage: false } })) : originalFetch(path, options));
  return render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>);
};
const problem = (status, errors = []) => Response.json({ status, title: "private-marker", detail: "SELECT private-marker", errors },
  { status, headers: { "Content-Type": "application/problem+json" } });
function http() {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json(authenticated)).mockResolvedValueOnce(Response.json(profile));
  vi.stubGlobal("fetch", fetch); return fetch;
}
async function edit(name = "Ángela 李") {
  await userEvent.setup().click(await screen.findByRole("button", { name: "Editar perfil" }));
  fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: name } });
}
const save = () => fireEvent.submit(screen.getByRole("form", { name: "Editar perfil" }));

describe("IF-14 private profile with controlled HTTP", () => {
  it("opens one profile dialog at a time and restores focus on close or Escape", async () => {
    http(); page();
    const browser = userEvent.setup();
    const editButton = await screen.findByRole("button", { name: "Editar perfil" });
    await browser.click(editButton);
    expect(screen.getByRole("dialog", { name: "Editar perfil" })).toBeVisible();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(screen.getByLabelText("Nombre")).toHaveFocus();
    await browser.click(screen.getByRole("button", { name: "Cerrar ventana" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(editButton).toHaveFocus();
    const emailButton = screen.getByRole("button", { name: "Cambiar correo electrónico" });
    await browser.click(emailButton);
    const emailDialog = screen.getByRole("dialog", { name: "Cambiar correo electrónico" });
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    fireEvent(emailDialog, new Event("cancel", { cancelable: true }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(emailButton).toHaveFocus();
    const passwordButton = screen.getByRole("button", { name: "Cambiar contraseña" });
    await browser.click(passwordButton);
    expect(screen.getByRole("dialog", { name: "Cambiar contraseña" })).toBeVisible();
    await browser.click(screen.getByRole("button", { name: "Cerrar ventana" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(passwordButton).toHaveFocus();
  });

  it("shares the account boundary, makes just one session request, and waits before requesting or exposing the profile", async () => {
    let resolveSession;
    client.setQueryData(sessionKey, authenticated); client.setQueryData(profileKey(user.id), profile);
    const fetch = vi.fn().mockImplementationOnce(() => new Promise(resolve => { resolveSession = resolve; }))
      .mockResolvedValueOnce(Response.json(profile)); vi.stubGlobal("fetch", fetch);
    page(); expect(screen.queryByText(profile.email)).not.toBeInTheDocument();
    await waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    await act(async () => { resolveSession(Response.json(authenticated)); });
    expect(await screen.findByText(profile.email)).toBeVisible();
    expect(screen.getByText(profile.phone)).toBeVisible(); expect(screen.getAllByRole("banner")).toHaveLength(1);
    const nav = within(screen.getByRole("navigation", { name: "Navegación de Mi cuenta" }));
    expect(nav.getByRole("link", { name: "Perfil" })).toHaveAttribute("aria-current", "page");
    expect(fetch.mock.calls.map(([path]) => path)).toEqual(["/api/v1/auth/session", "/api/v1/users/me"]);
    expect(client.getQueryCache().find({ queryKey: profileKey(user.id) }).meta.private).toBe(true);
    expect(fetch.mock.calls[1][1]).toMatchObject({ credentials: "same-origin", cache: "no-store" });
  });

  it.each(["anonymous", "expired"])("does not fetch private data with a confirmed %s session", async mode => {
    if (mode === "expired") client.setQueryData(sessionKey, authenticated);
    const fetch = vi.fn().mockResolvedValueOnce(Response.json(anonymousSession)); vi.stubGlobal("fetch", fetch);
    page(); await screen.findByRole("form", { name: "Inicio de sesión" }); expect(fetch.mock.calls.map(([path]) => path)).not.toContain("/api/v1/users/me");
    expect(screen.queryByText(profile.email)).not.toBeInTheDocument();
  });

  it("never fetches a profile when session verification fails", async () => {
    client.setQueryData(sessionKey, authenticated);
    const fetch = vi.fn().mockRejectedValueOnce(new TypeError("private-marker")); vi.stubGlobal("fetch", fetch);
    page(); expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido confirmar tu acceso");
    expect(fetch).toHaveBeenCalledOnce(); expect(screen.queryByText(profile.email)).not.toBeInTheDocument();
  });

  it.each(["wrong-owner", "extra-field", "missing-field", "403", "500"])("rejects an invalid or denied profile GET (%s) without private disclosure or automatic retry", async kind => {
    const data = { ...profile };
    if (kind === "wrong-owner") { data.id = "26"; data.name = "Other private marker"; }
    if (kind === "extra-field") data.secret = "private-marker";
    if (kind === "missing-field") delete data.phone;
    const fetch = vi.fn().mockResolvedValueOnce(Response.json(authenticated))
      .mockResolvedValueOnce(["403", "500"].includes(kind) ? problem(Number(kind)) : Response.json(data));
    vi.stubGlobal("fetch", fetch); page();
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido consultar tu perfil");
    expect(screen.queryByText(/person@example|private.marker/iu)).not.toBeInTheDocument();
    expect(client.getQueryData(profileKey(user.id))).toBeUndefined(); expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("saves only the edited fields, preserves Unicode/phone formatting, updates the private cache and shared greeting", async () => {
    const updated = { ...profile, name: "Ángela 李", phone: "+34 000 123 459" };
    const fetch = http().mockResolvedValueOnce(Response.json({ csrfToken: token })).mockResolvedValueOnce(Response.json(updated));
    page(); await edit(); fireEvent.change(screen.getByLabelText("Teléfono"), { target: { value: updated.phone } });
    expect(screen.queryByRole("textbox", { name: "Correo electrónico" })).not.toBeInTheDocument();
    save(); save(); expect(await screen.findByText("Perfil actualizado.")).toBeVisible();
    expect(screen.getByText("Perfil actualizado.")).not.toHaveFocus();
    const [, options] = fetch.mock.calls[3];
    expect(options).toMatchObject({ method: "PATCH", credentials: "same-origin", cache: "no-store", headers: { "X-CSRF-Token": token } });
    expect(JSON.parse(options.body)).toEqual({ name: updated.name, phone: updated.phone });
    expect(fetch).toHaveBeenCalledTimes(4); expect(client.getQueryData(profileKey(user.id))).toEqual(updated);
    expect(client.getQueryData(sessionKey).user.name).toBe(updated.name);
    expect(JSON.stringify(client.getQueryCache().getAll().map(q => q.state.data))).not.toContain(token);
    expect(client.getMutationCache().getAll()).toHaveLength(0);
    fetch.mockResolvedValueOnce(Response.json({ authenticated: true, user: { ...user, name: updated.name } }));
    await userEvent.setup().click(screen.getByRole("link", { name: "Resumen" }));
    expect(await screen.findByRole("button", { name: "Opciones de cuenta de Ángela 李" })).toBeVisible();
  });

  it("rejects a changed invalid phone before sending a request", async () => {
    const fetch = vi.fn(async path => path === "/api/v1/users/me" ? Response.json(profile) : Response.json({ authenticated: true, user }));
    vi.stubGlobal("fetch", fetch); page(); await edit();
    fireEvent.change(screen.getByLabelText("Teléfono"), { target: { value: "123-4567" } });
    await userEvent.setup().click(screen.getByRole("button", { name: "Guardar" }));
    expect(screen.getByLabelText("Teléfono")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Teléfono")).toHaveAccessibleDescription(/7 y 15 dígitos/u);
    expect(fetch.mock.calls.some(([, options]) => options?.method === "PATCH")).toBe(false);
  });

  it.each(["name", "lastName", "phone"])("validates blank %s accessibly without a request or arbitrary length limits", async field => {
    const fetch = http(); page(); await edit("x".repeat(500));
    const label = { name: "Nombre", lastName: "Apellidos", phone: "Teléfono" }[field];
    fireEvent.change(screen.getByLabelText(label), { target: { value: "   " } }); save();
    expect(await screen.findByRole("alert")).toHaveTextContent("Revisa los campos");
    expect(screen.getByLabelText(label)).toHaveAttribute("aria-invalid", "true"); expect(screen.getByLabelText(label)).toHaveFocus();
    expect(screen.getByLabelText(label)).toHaveAccessibleDescription(/Introduce tu/u); expect(fetch).toHaveBeenCalledTimes(2);
    expect(screen.getByLabelText("Nombre")).not.toHaveAttribute("maxlength");
  });

  it("cancels editing and refuses an empty change without CSRF or PATCH", async () => {
    const fetch = http(); page(); await edit(profile.name); save();
    expect(await screen.findByRole("alert")).toHaveTextContent("Modifica al menos un campo");
    await userEvent.setup().click(screen.getByRole("button", { name: "Cerrar ventana" }));
    expect(await screen.findByRole("button", { name: "Editar perfil" })).toHaveFocus(); expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("keeps the form and safely maps server 422 fields without exposing problem details", async () => {
    const fetch = http().mockResolvedValueOnce(Response.json({ csrfToken: token }))
      .mockResolvedValueOnce(problem(422, [{ source: "body", field: "/phone", code: "invalid_value" }]));
    page(); await edit(); save(); expect(await screen.findByRole("alert")).toHaveTextContent("servidor ha rechazado");
    await waitFor(() => expect(screen.getByLabelText("Teléfono")).toHaveFocus()); expect(screen.getByLabelText("Nombre")).toHaveValue("Ángela 李");
    expect(screen.queryByText(/private-marker/u)).not.toBeInTheDocument(); expect(fetch).toHaveBeenCalledTimes(4);
  });

  it.each(["csrf", "patch"])("handles 403 at %s without a replay or session claim", async stage => {
    const fetch = http();
    if (stage === "patch") fetch.mockResolvedValueOnce(Response.json({ csrfToken: token }));
    fetch.mockResolvedValueOnce(problem(403)); page(); await edit(); save();
    expect(await screen.findByRole("alert")).toHaveTextContent("seguridad del envío");
    expect(screen.getByRole("form", { name: "Editar perfil" })).toBeVisible();
    expect(client.getQueryData(sessionKey)).toEqual(authenticated);
    expect(fetch).toHaveBeenCalledTimes(stage === "patch" ? 4 : 3);
  });

  it.each(["get", "patch"])("clears private data and redirects after authoritative 401 at %s", async stage => {
    const fetch = vi.fn().mockResolvedValueOnce(Response.json(authenticated)); vi.stubGlobal("fetch", fetch);
    if (stage === "patch") fetch.mockResolvedValueOnce(Response.json(profile)).mockResolvedValueOnce(Response.json({ csrfToken: token }));
    fetch.mockResolvedValueOnce(problem(401)); page(); if (stage === "patch") { await edit(); save(); }
    await screen.findByRole("form", { name: "Inicio de sesión" });
    expect(client.getQueryData(profileKey(user.id))).toBeUndefined(); expect(screen.queryByText(profile.email)).not.toBeInTheDocument();
  });

  it.each(["network", "500", "malformed"])("recovers an uncertain %s PATCH through explicit GET only", async fault => {
    const fetch = http().mockResolvedValueOnce(Response.json({ csrfToken: token }));
    if (fault === "network") fetch.mockRejectedValueOnce(new TypeError("private-marker"));
    else fetch.mockResolvedValueOnce(fault === "500" ? problem(500) : Response.json({ secret: "private-marker" }));
    fetch.mockResolvedValueOnce(Response.json({ ...profile, name: "Ángela 李" }));
    page(); await edit(); save(); expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido confirmar el guardado");
    expect(screen.queryByRole("button", { name: "Guardar" })).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Comprobar datos" }));
    expect(await screen.findByText("Datos comprobados con el servidor.")).toBeVisible();
    expect(within(screen.getByRole("main")).getByText("Ángela 李")).toBeVisible(); expect(client.getQueryData(sessionKey).user.name).toBe("Ángela 李");
    expect(fetch.mock.calls.filter(([, options]) => options.method === "PATCH")).toHaveLength(1);
  });

  it("makes no PATCH when obtaining CSRF fails and retries a profile GET only on demand", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(Response.json(authenticated)).mockRejectedValueOnce(new TypeError("offline"))
      .mockResolvedValueOnce(Response.json(profile)).mockRejectedValueOnce(new TypeError("offline")); vi.stubGlobal("fetch", fetch);
    page(); await screen.findByRole("alert"); expect(fetch).toHaveBeenCalledTimes(2);
    await userEvent.setup().click(screen.getByRole("button", { name: "Comprobar datos" }));
    await edit(); save(); expect(await screen.findByRole("alert")).toHaveTextContent("preparar el guardado");
    expect(fetch.mock.calls.some(([, options]) => options.method === "PATCH")).toBe(false);
  });

  it("does not re-enable editing when the recovery GET fails and does not repeat the uncertain PATCH", async () => {
    const fetch = http().mockResolvedValueOnce(Response.json({ csrfToken: token }))
      .mockRejectedValueOnce(new TypeError("offline")).mockRejectedValueOnce(new TypeError("offline"));
    page(); await edit(); save(); await screen.findByRole("alert");
    await userEvent.setup().click(screen.getByRole("button", { name: "Comprobar datos" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido consultar tu perfil");
    expect(screen.queryByRole("button", { name: "Editar perfil" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Guardar" })).not.toBeInTheDocument();
    expect(fetch.mock.calls.filter(([, options]) => options.method === "PATCH")).toHaveLength(1);
  });

  it.each(["get", "patch"])("a late %s response cannot repopulate private data after logout", async stage => {
    let resolveLate;
    const fetch = vi.fn().mockResolvedValueOnce(Response.json(authenticated)); vi.stubGlobal("fetch", fetch);
    if (stage === "patch") fetch.mockResolvedValueOnce(Response.json(profile)).mockResolvedValueOnce(Response.json({ csrfToken: token }));
    fetch.mockImplementationOnce(() => new Promise(resolve => { resolveLate = resolve; }));
    page(); if (stage === "patch") { await edit(); save(); }
    await waitFor(() => expect(resolveLate).toBeTypeOf("function"));
    await act(async () => { await replaceSession(client, anonymousSession); });
    await screen.findByRole("form", { name: "Inicio de sesión" });
    await act(async () => { resolveLate(Response.json({ ...profile, name: "Late private marker" })); });
    expect(client.getQueryData(profileKey(user.id))).toBeUndefined(); expect(client.getQueryData(sessionKey)).toEqual(anonymousSession);
    expect(screen.queryByText(/person@example|Late private/u)).not.toBeInTheDocument();
  });

  it("does not submit a mutation after a late CSRF response from a departed session", async () => {
    let resolveCsrf;
    const fetch = http().mockImplementationOnce(() => new Promise(resolve => { resolveCsrf = resolve; }));
    page(); await edit(); save(); await waitFor(() => expect(resolveCsrf).toBeTypeOf("function"));
    await act(async () => { await replaceSession(client, anonymousSession); });
    await screen.findByRole("form", { name: "Inicio de sesión" });
    await act(async () => { resolveCsrf(Response.json({ csrfToken: token })); });
    expect(fetch.mock.calls.some(([, options]) => options.method === "PATCH")).toBe(false);
    expect(client.getQueryData(profileKey(user.id))).toBeUndefined();
  });

  it("an old mutation cannot overwrite a newly verified identity's profile or session", async () => {
    let resolveLate;
    const otherUser = { ...user, id: "26", name: "Otro titular" }, otherSession = { authenticated: true, user: otherUser };
    const fetch = http().mockResolvedValueOnce(Response.json({ csrfToken: token }))
      .mockImplementationOnce(() => new Promise(resolve => { resolveLate = resolve; }));
    page(); await edit(); save(); await waitFor(() => expect(resolveLate).toBeTypeOf("function"));
    await act(async () => { await replaceSession(client, otherSession); });
    fetch.mockResolvedValueOnce(Response.json(otherSession)).mockResolvedValueOnce(Response.json({ ...profile, id: "26", name: otherUser.name }));
    await userEvent.setup().click(await screen.findByRole("button", { name: "Comprobar sesión", exact: true }));
    await screen.findByText("Otro titular");
    await act(async () => { resolveLate(Response.json({ ...profile, name: "Late private marker" })); });
    expect(client.getQueryData(sessionKey)).toEqual(otherSession); expect(client.getQueryData(profileKey("25"))).toBeUndefined();
    expect(client.getQueryData(profileKey("26")).name).toBe("Otro titular");
    expect(screen.queryByText(/Late private/u)).not.toBeInTheDocument();
  });
});
