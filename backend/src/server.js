import app from "./app.js";

const port = Number(process.env.PORT ?? 3000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT debe ser un número entero entre 1 y 65535");
}

app.listen(port, (error) => {
  if (error) {
    console.error("Error al iniciar CafeRacer API:", error);
    process.exitCode = 1;
    return;
  }

  console.log(`CafeRacer API escuchando en http://localhost:${port}`);
});
