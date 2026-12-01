import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import App from "../../../app/App/App.jsx";
import {
  sessionKey,
  anonymousSession,
  replaceSession,
} from "../../auth/session.js";

const user = {
  id: "25",
  name: "Eva 李",
  administrativeRole: null,
  managedEstablishmentId: null,
};
const authenticated = { authenticated: true, user };
const emptyMembership = { membership: null, pendingRequest: null };
let client;
beforeEach(() => {
  client = new QueryClient();
  window.history.replaceState(null, "", "/cuenta");
});
afterEach(() => {
  client.clear();
  window.history.replaceState(null, "", "/");
});
const page = () => {
  const originalFetch = globalThis.fetch;
  vi.stubGlobal("fetch", (path, options) =>
    path === "/api/v1/me/reservations?page=1&pageSize=100"
      ? Promise.resolve(
          Response.json({
            items: [],
            pagination: { page: 1, pageSize: 100, hasNextPage: false },
          }),
        )
      : originalFetch(path, options),
  );
  return render(
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>,
  );
};

describe("IF-13 /cuenta entry with a fresh server decision", () => {
  it("validates cached identity before rendering private information and uses one shared-header request", async () => {
    let resolveSession;
    client.setQueryData(sessionKey, authenticated);
    const fetch = vi
      .fn(async (path) =>
        Response.json(
          path === "/api/v1/memberships/me" ? emptyMembership : { balance: 0 },
        ),
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveSession = resolve;
          }),
      );
    vi.stubGlobal("fetch", fetch);
    page();
    expect(await screen.findByText(/Comprobando la sesión/)).toBeVisible();
    expect(screen.queryByText(/Eva 李/u)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("navigation", { name: "Navegación de Mi cuenta" }),
    ).not.toBeInTheDocument();
    await waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    await act(async () => {
      resolveSession(Response.json(authenticated));
    });
    expect(
      await screen.findByRole("button", {
        name: "Opciones de cuenta de Eva 李",
      }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Resumen", level: 1 }),
    ).toHaveFocus();
    const personal = within(
      screen.getByRole("navigation", { name: "Navegación de Mi cuenta" }),
    );
    expect(personal.getAllByRole("link")).toHaveLength(5);
    expect(personal.getByRole("link", { name: "Resumen" })).toHaveAttribute(
      "href",
      "/cuenta",
    );
    expect(personal.getByRole("link", { name: "Perfil" })).toHaveAttribute(
      "href",
      "/cuenta/perfil",
    );
    expect(personal.getByRole("link", { name: "Créditos" })).toHaveAttribute(
      "href",
      "/cuenta/creditos",
    );
    expect(personal.getByRole("link", { name: "Membresía" })).toHaveAttribute(
      "href",
      "/cuenta/membresia",
    );
    expect(personal.getByRole("link", { name: "Reservas" })).toHaveAttribute(
      "href",
      "/cuenta/reservas",
    );
    expect(screen.getAllByRole("banner")).toHaveLength(1);
  });

  it.each(["anonymous", "expired"])(
    "redirects confirmed %s to login and discards old private caches",
    async (mode) => {
      if (mode === "expired") client.setQueryData(sessionKey, authenticated);
      client.setQueryData(["private", "profile"], "old-private-marker");
      const fetch = vi
        .fn()
        .mockResolvedValueOnce(Response.json(anonymousSession));
      vi.stubGlobal("fetch", fetch);
      page();
      expect(screen.queryByText(/Eva 李/u)).not.toBeInTheDocument();
      expect(
        await screen.findByRole("form", { name: "Inicio de sesión" }),
      ).toBeVisible();
      expect(window.location.pathname).toBe("/iniciar-sesion");
      expect(client.getQueryData(["private", "profile"])).toBeUndefined();
      expect(
        fetch.mock.calls.filter(([path]) => path === "/api/v1/auth/session"),
      ).toHaveLength(1);
    },
  );

  it.each(["cached-authenticated", "cached-anonymous"])(
    "shows error without disclosure or redirect when entry check fails with %s",
    async (cached) => {
      client.setQueryData(
        sessionKey,
        cached === "cached-authenticated" ? authenticated : anonymousSession,
      );
      const fetch = vi
        .fn()
        .mockRejectedValueOnce(new TypeError("private-marker"));
      vi.stubGlobal("fetch", fetch);
      page();
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "No se ha podido confirmar tu acceso",
      );
      expect(screen.getByRole("alert")).toHaveFocus();
      expect(window.location.pathname).toBe("/cuenta");
      expect(
        screen.queryByText(/Eva 李|private-marker/u),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("navigation", { name: "Navegación de Mi cuenta" }),
      ).not.toBeInTheDocument();
      expect(fetch).toHaveBeenCalledOnce();
    },
  );

  it("retries only on demand, prevents repeated checks and reveals only a newly confirmed identity", async () => {
    let resolveRetry;
    client.setQueryData(sessionKey, authenticated);
    const other = {
      authenticated: true,
      user: { ...user, id: "26", name: "Otro titular" },
    };
    const fetch = vi
      .fn(async (path) =>
        Response.json(
          path === "/api/v1/memberships/me" ? emptyMembership : { balance: 0 },
        ),
      )
      .mockRejectedValueOnce(new TypeError("offline"))
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveRetry = resolve;
          }),
      );
    vi.stubGlobal("fetch", fetch);
    page();
    await screen.findByRole("alert");
    const button = screen.getByRole("button", {
      name: "Comprobar sesión",
      exact: true,
    });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(screen.queryByText(/Eva 李|Otro titular/u)).not.toBeInTheDocument();
    await act(async () => {
      resolveRetry(Response.json(other));
    });
    expect(
      await screen.findByRole("button", {
        name: "Opciones de cuenta de Otro titular",
      }),
    ).toBeVisible();
    expect(screen.queryByText(/Eva 李/u)).not.toBeInTheDocument();
  });

  it("does not redirect from cached anonymous state while a fresh authenticated response is pending", async () => {
    let resolveSession;
    client.setQueryData(sessionKey, anonymousSession);
    vi.stubGlobal(
      "fetch",
      vi
        .fn(async (path) =>
          Response.json(
            path === "/api/v1/memberships/me"
              ? emptyMembership
              : { balance: 0 },
          ),
        )
        .mockImplementationOnce(
          () =>
            new Promise((resolve) => {
              resolveSession = resolve;
            }),
        ),
    );
    page();
    expect(window.location.pathname).toBe("/cuenta");
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
    await waitFor(() => expect(resolveSession).toBeTypeOf("function"));
    await act(async () => {
      resolveSession(Response.json(authenticated));
    });
    expect(
      await screen.findByRole("button", {
        name: "Opciones de cuenta de Eva 李",
      }),
    ).toBeVisible();
  });

  it("rechecks on every re-entry, including a cache still marked infinitely fresh", async () => {
    const fetch = vi
      .fn()
      .mockImplementation(async (path) =>
        Response.json(
          path === "/api/v1/credits/me"
            ? { balance: 0 }
            : path === "/api/v1/memberships/me"
              ? emptyMembership
              : authenticated,
        ),
      );
    vi.stubGlobal("fetch", fetch);
    const first = page();
    await screen.findByRole("button", { name: "Opciones de cuenta de Eva 李" });
    first.unmount();
    page();
    expect(screen.queryByText(/Eva 李/u)).not.toBeInTheDocument();
    await screen.findByRole("button", { name: "Opciones de cuenta de Eva 李" });
    expect(
      fetch.mock.calls.filter(([path]) => path === "/api/v1/auth/session"),
    ).toHaveLength(2);
  });

  it("hides previous and new identity until a changed session has been expressly verified", async () => {
    const other = {
      authenticated: true,
      user: { ...user, id: "26", name: "Otro titular" },
    };
    let current = authenticated;
    const fetch = vi.fn(async (path) =>
      Response.json(
        path === "/api/v1/credits/me"
          ? { balance: 0 }
          : path === "/api/v1/memberships/me"
            ? emptyMembership
            : current,
      ),
    );
    vi.stubGlobal("fetch", fetch);
    page();
    await screen.findByRole("button", { name: "Opciones de cuenta de Eva 李" });
    current = other;
    await act(async () => {
      await replaceSession(client, other);
    });
    await waitFor(() =>
      expect(
        screen.queryByRole("region", { name: "Resumen de Mi cuenta" }),
      ).not.toBeInTheDocument(),
    );
    await userEvent
      .setup()
      .click(
        screen.getByRole("button", { name: "Comprobar sesión", exact: true }),
      );
    expect(
      await screen.findByRole("button", {
        name: "Opciones de cuenta de Otro titular",
      }),
    ).toBeVisible();
  });

  it("hides personal data after a role or assignment changes until the session is checked", async () => {
    const changed = {
      authenticated: true,
      user: {
        ...user,
        administrativeRole: "establishment_manager",
        managedEstablishmentId: "7",
      },
    };
    let current = authenticated;
    const fetch = vi.fn(async (path) =>
      Response.json(
        path === "/api/v1/credits/me"
          ? { balance: 0 }
          : path === "/api/v1/memberships/me"
            ? emptyMembership
            : current,
      ),
    );
    vi.stubGlobal("fetch", fetch);
    page();
    await screen.findByRole("button", { name: "Opciones de cuenta de Eva 李" });
    current = changed;
    await act(async () => {
      await replaceSession(client, changed);
    });
    expect(
      screen.queryByRole("region", { name: "Resumen de Mi cuenta" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("navigation", { name: "Navegación de Mi cuenta" }),
    ).not.toBeInTheDocument();
    await userEvent
      .setup()
      .click(
        screen.getByRole("button", { name: "Comprobar sesión", exact: true }),
      );
    expect(
      await screen.findByRole("button", {
        name: "Opciones de cuenta de Eva 李",
      }),
    ).toBeVisible();
  });

  it("logout inside the private area removes identity and redirects to the implemented login route", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(Response.json(authenticated))
      .mockResolvedValueOnce(Response.json({ balance: 0 }))
      .mockResolvedValueOnce(Response.json(emptyMembership))
      .mockResolvedValueOnce(Response.json({ csrfToken: "x".repeat(43) }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetch);
    page();
    await screen.findByRole("button", { name: "Opciones de cuenta de Eva 李" });
    const browser = userEvent.setup();
    await browser.click(
      screen.getByRole("button", { name: /Opciones de cuenta/u }),
    );
    await browser.click(
      screen.getByRole("button", { name: "Cerrar sesión", exact: true }),
    );
    await waitFor(() =>
      expect(screen.getByText("Sesión cerrada.")).toBeVisible(),
    );
    expect(
      await screen.findByRole("form", { name: "Inicio de sesión" }),
    ).toBeVisible();
    expect(window.location.pathname).toBe("/iniciar-sesion");
    expect(screen.queryByText(/Eva 李/u)).not.toBeInTheDocument();
    expect(
      fetch.mock.calls
        .map(([path]) => path)
        .filter((path) => path !== "/api/v1/activities?type=all"),
    ).toEqual([
      "/api/v1/auth/session",
      "/api/v1/credits/me",
      "/api/v1/memberships/me",
      "/api/v1/auth/csrf",
      "/api/v1/auth/logout",
    ]);
  });

  it("never displays a late entry response after leaving the private route", async () => {
    let resolveSession;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveSession = resolve;
          }),
      ),
    );
    const view = page();
    await waitFor(() => expect(resolveSession).toBeTypeOf("function"));
    view.unmount();
    await act(async () => {
      resolveSession(Response.json(authenticated));
    });
    expect(screen.queryByText(/Eva 李/u)).not.toBeInTheDocument();
    expect(client.getQueryData(sessionKey)).toBeUndefined();
  });

  it("does not start an entry request after the route has already unmounted", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const view = page();
    view.unmount();
    await act(async () => {
      await Promise.resolve();
    });
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.queryByText(/Eva 李/u)).not.toBeInTheDocument();
  });

  it("keeps shared elements mounted across repeated personal navigation without another session request", async () => {
    const fetch = vi.fn(async (path) =>
      path === "/api/v1/auth/session"
        ? Response.json(authenticated)
        : Response.json({ status: 500 }, { status: 500 }),
    );
    vi.stubGlobal("fetch", fetch);
    page();
    await screen.findByRole("button", { name: "Opciones de cuenta de Eva 李" });
    const browser = userEvent.setup(),
      header = screen.getByRole("banner");
    const nav = screen.getByRole("navigation", {
      name: "Navegación de Mi cuenta",
    });
    const title = screen.getByRole("heading", { name: "Resumen", level: 1 });
    const eyebrow = screen.getByText("Área personal"),
      originalDocument = document;
    for (const name of [
      "Perfil",
      "Membresía",
      "Créditos",
      "Reservas",
      "Resumen",
      "Perfil",
      "Resumen",
    ]) {
      await browser.click(within(nav).getByRole("link", { name, exact: true }));
      await waitFor(() =>
        expect(
          within(nav).getByRole("link", { name, exact: true }),
        ).toHaveAttribute("aria-current", "page"),
      );
      expect(screen.getByRole("banner")).toBe(header);
      expect(
        screen.getByRole("navigation", { name: "Navegación de Mi cuenta" }),
      ).toBe(nav);
      expect(screen.getByRole("heading", { name, level: 1 })).toBe(title);
      expect(screen.getByText("Área personal")).toBe(eyebrow);
      expect(
        screen.getByRole("button", { name: "Opciones de cuenta de Eva 李" }),
      ).toBeVisible();
      expect(document).toBe(originalDocument);
    }
    expect(
      fetch.mock.calls.filter(([path]) => path === "/api/v1/auth/session"),
    ).toHaveLength(1);
  });

  it("closes the compact navigation on Escape, outside interaction and route selection", async () => {
    const fetch = vi.fn(async (path) =>
      path === "/api/v1/auth/session"
        ? Response.json(authenticated)
        : Response.json({ status: 500 }, { status: 500 }),
    );
    vi.stubGlobal("fetch", fetch);
    page();
    const nav = await screen.findByRole("navigation", {
      name: "Navegación de Mi cuenta",
    });
    const toggle = within(nav).getByLabelText("Sección de Mi cuenta: Resumen");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    fireEvent.pointerDown(document.body);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    fireEvent.click(
      within(nav).getByRole("link", { name: "Perfil", exact: true }),
    );
    expect(
      screen.getByRole("heading", { name: "Perfil", level: 1 }),
    ).toBeVisible();
    expect(
      within(nav).getByLabelText("Sección de Mi cuenta: Perfil"),
    ).toHaveAttribute("aria-expanded", "false");
  });

  it("rechecks after leaving the personal area and returning from a public page", async () => {
    let resolveAgain,
      sessionReads = 0;
    const fetch = vi.fn(async (path) => {
      if (path === "/api/v1/auth/session")
        return ++sessionReads === 1
          ? Response.json(authenticated)
          : new Promise((resolve) => {
              resolveAgain = resolve;
            });
      if (path === "/api/v1/credits/me") return Response.json({ balance: 0 });
      if (path === "/api/v1/memberships/me")
        return Response.json(emptyMembership);
      return Response.json({ items: [] });
    });
    vi.stubGlobal("fetch", fetch);
    page();
    await screen.findByRole("button", { name: "Opciones de cuenta de Eva 李" });
    const browser = userEvent.setup();
    await browser.click(
      within(screen.getByRole("banner")).getByRole("link", {
        name: "CafeRacer · Inicio",
      }),
    );
    await browser.click(
      await screen.findByRole("button", { name: /Opciones de cuenta/u }),
    );
    await browser.click(
      within(screen.getByRole("banner")).getByRole("link", {
        name: "Mi cuenta",
      }),
    );
    expect(
      screen.queryByRole("region", { name: "Resumen de Mi cuenta" }),
    ).not.toBeInTheDocument();
    await waitFor(() => expect(resolveAgain).toBeTypeOf("function"));
    await act(async () => {
      resolveAgain(Response.json(anonymousSession));
    });
    expect(
      await screen.findByRole("form", { name: "Inicio de sesión" }),
    ).toBeVisible();
    expect(sessionReads).toBe(2);
  });

  it("an uncertain logout hides account data without claiming success or redirecting until the session is checked", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(Response.json(authenticated))
      .mockResolvedValueOnce(Response.json({ balance: 0 }))
      .mockResolvedValueOnce(Response.json(emptyMembership))
      .mockResolvedValueOnce(Response.json({ csrfToken: "x".repeat(43) }))
      .mockRejectedValueOnce(new TypeError("offline"))
      .mockResolvedValueOnce(Response.json(anonymousSession));
    vi.stubGlobal("fetch", fetch);
    page();
    await screen.findByRole("button", { name: "Opciones de cuenta de Eva 李" });
    const browser = userEvent.setup();
    await browser.click(
      screen.getByRole("button", { name: /Opciones de cuenta/u }),
    );
    await browser.click(
      screen.getByRole("button", { name: "Cerrar sesión", exact: true }),
    );
    await waitFor(() =>
      expect(screen.queryByText(/Eva 李/u)).not.toBeInTheDocument(),
    );
    expect(screen.queryByText("Sesión cerrada.")).not.toBeInTheDocument();
    expect(window.location.pathname).toBe("/cuenta");
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Comprobar acceso" }));
    expect(
      await screen.findByRole("form", { name: "Inicio de sesión" }),
    ).toBeVisible();
  });
});
