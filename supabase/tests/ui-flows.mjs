import assert from "node:assert/strict";
import { chromium } from "playwright-core";

export async function checkBrowserFlows(origin, cookieHeader, doctor) {
  const browser = await chromium.launch({
    executablePath: process.env.OPTIZAP_BROWSER_PATH || undefined,
  });
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    await page.goto(origin + "/recuperar");
    await page.getByLabel("Correo electrónico").fill("test@example.test");
    await page.getByRole("button", {name: "Enviar enlace"}).click();
    await page.getByText(/Si el correo tiene cuenta/).waitFor();
    await page.goto(origin + "/api/auth/callback?code=valid-code");
    await page.getByLabel("Nueva contraseña", {exact: true}).fill("Updated-only-in-fixture");
    await page.getByLabel("Confirmar contraseña").fill("Updated-only-in-fixture");
    await page.getByRole("button", {name: "Guardar contraseña"}).click();
    await page.getByText("Tu contraseña se guardó.").waitFor();
    await context.clearCookies();
    await context.addCookies(
      cookieHeader.split("; ").map((pair) => {
        const i = pair.indexOf("=");
        return {
          name: pair.slice(0, i),
          value: pair.slice(i + 1),
          url: origin,
        };
      }),
    );
    const patient = {
      id: "00000000-0000-4000-8000-000000000002",
      full_name: "Paciente de prueba",
    };
    const second = {
      ...patient,
      id: "00000000-0000-4000-8000-000000000003",
      full_name: "Segundo paciente",
    };
    const slot = {
      starts_at: "2099-03-01T16:15:00Z",
      ends_at: "2099-03-01T17:00:00Z",
    };
    const appointment = {
      id: "00000000-0000-4000-8000-000000000004",
      patient_id: patient.id,
      optometrist_id: doctor,
      status: "scheduled",
      ...slot,
    };
    let appointments = [],
      written,
      exam,
      failBooking = true;
    const list = (items) => ({
      items,
      total: items.length,
      limit: 100,
      offset: 0,
    });
    await context.route("**/api/**", async (route) => {
      const req = route.request(),
        url = new URL(req.url()),
        path = url.pathname;
      let data;
      if (path === "/api/patients") data = list([patient, second]);
      else if (path.includes("/history"))
        data = exam && path.includes(second.id) ? {patient:second,total:1,records:[{...exam.record,id:"exam-1",examined_at:new Date().toISOString(),notes:"Nota interna de ensayo",prescriptions:exam.prescriptions.map(rx=>({...rx,id:rx.eye}))}]} : { patient, records: [], total: 0 };
      else if (path === "/api/optometrists")
        data = [{ id: doctor, full_name: "Optometrista de prueba" }];
      else if (path.endsWith("/availability"))
        data = url.searchParams.get("date") === "2099-03-01" ? [slot] : [];
      else if (path === "/api/appointments" && req.method() === "GET")
        data = list(appointments);
      else if (
        path === "/api/appointments" ||
        path === "/api/appointments/" + appointment.id
      ) {
        written = req.postDataJSON();
        if (failBooking) {
          failBooking = false;
          return route.fulfill({
            status: 409,
            json: {
              error: { code: "SLOT_UNAVAILABLE", message: "Horario ocupado." },
            },
          });
        }
        appointments = [appointment];
        data = appointment;
      } else if (path === "/api/clinical-exams") {
        exam = req.postDataJSON();
        data = { record: exam.record, prescriptions: exam.prescriptions };
      } else if (path === "/api/brands") data = [];
      else if (
        path === "/api/catalog/frames" &&
        url.searchParams.get("search") === "QA"
      ) {
        const offset = Number(url.searchParams.get("offset") ?? 0);
        const items = Array.from(
          { length: Math.min(100, 101 - offset) },
          (_, i) => ({
            id: String(offset + i),
            name: "QA modelo " + (offset + i),
            sku: "QA-" + (offset + i),
            segment: "solar",
            brand: { name: "Marca QA", slug: "marca-qa" },
            material: "metal",
            color: "Azul",
            shape: "redondo",
            price: 100,
            stock: 1,
            lens_width_mm: 54,
            bridge_width_mm: 18,
            temple_length_mm: 145,
          }),
        );
        data = { items, total: 101, offset, limit: 100 };
      } else if (path.startsWith("/api/catalog/")) data = list([]);
      else return route.continue();
      await route.fulfill({ json: { data } });
    });
    await page.goto(origin + "/historial");
    await page
      .getByRole("combobox", { name: /^Paciente/ })
      .selectOption(patient.id);
    const diagnosis = page.getByLabel("Diagnóstico");
    assert.equal(await diagnosis.inputValue(), "");
    await diagnosis.fill("Borrador A");
    await page
      .getByRole("combobox", { name: /^Paciente/ })
      .selectOption(second.id);
    assert.equal(await diagnosis.inputValue(), "");
    for (const eye of ["OD", "OI"]) {
      const group = page.getByRole("group", { name: eye, exact: true });
      for (const field of ["Esfera", "Cilindro", "Adición"]) {
        const input = group.getByLabel(field, { exact: true });
        assert.equal(await input.inputValue(), "");
        await input.fill("0");
      }
    }
    await page
      .getByRole("button", { name: "Guardar consulta de Segundo paciente" })
      .click();
    await page.getByText("Consulta guardada.", { exact: true }).waitFor();
    assert.equal(exam.record.patient_id, second.id);
    assert.equal(exam.record.diagnosis, null);
    assert.deepEqual(
      exam.prescriptions.map((p) => p.eye),
      ["OD", "OI"],
    );
    await page.getByRole("button",{name:"Receta óptica"}).click();
    const prescription=page.getByRole("dialog");
    assert.match(await prescription.innerText(),/Segundo paciente/);
    assert.match(await prescription.innerText(),/OI · Esf/);
    await page.emulateMedia({media:"print"});
    assert.ok(!(await page.getByText("Nota interna de ensayo",{exact:true}).isVisible()));
    assert.ok((await page.pdf({width:"80mm",height:"150mm"})).length>1000);
    await page.emulateMedia({media:"screen"});
    await prescription.getByRole("button",{name:"Cerrar",exact:true}).click();
    await page.goto(origin + "/citas");
    await page
      .getByRole("combobox", { name: /^Paciente/ })
      .selectOption(patient.id);
    await page
      .getByText("Sin turnos disponibles", { exact: true })
      .waitFor({ state: "attached" });
    const save = page.getByRole("button", { name: "Guardar cita" });
    assert.ok(await save.isDisabled());
    await page.getByLabel("Fecha", { exact: true }).fill("2099-03-01");
    const times = page.getByLabel("Horario disponible", { exact: false });
    await times.selectOption(slot.starts_at);
    assert.match(await times.inputValue(), /T16:15/);
    await save.click();
    await page.getByText("Horario ocupado.", { exact: true }).waitFor();
    await times.selectOption(slot.starts_at);
    await save.click();
    await page.getByText("Cita registrada.", { exact: true }).waitFor();
    assert.equal(written.patient_id, patient.id);
    assert.equal(written.ends_at, slot.ends_at);
    await page
      .getByRole("button", { name: "Reprogramar", exact: true })
      .click();
    await times.selectOption(slot.starts_at);
    await save.click();
    await page.getByText("Cita reprogramada.", { exact: true }).waitFor();
    const secondTab = await context.newPage();
    secondTab.setDefaultTimeout(10000);
    await secondTab.goto(origin + "/historial");
    await secondTab
      .getByRole("combobox", { name: /^Paciente/ })
      .selectOption(second.id);
    await secondTab.getByText("Historial de Segundo paciente").waitFor();
    const signOutResult = page.waitForResponse(
      (r) => new URL(r.url()).pathname === "/api/auth/logout",
    );
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    const signOutResponse = await signOutResult;
    assert.equal(signOutResponse.status(), 200);
    await page.waitForURL((url) => url.pathname === "/login", {
      waitUntil: "commit",
    });
    await page.goto(origin + "/historial");
    assert.equal(new URL(page.url()).pathname, "/login");
    await secondTab.getByText("Inicia sesión para continuar").waitFor();
    assert.ok(
      !(await secondTab.locator("body").innerText()).includes(second.full_name),
    );
    assert.ok(
      !(await page.locator("body").innerText()).includes(second.full_name),
    );
    await page.goto(origin + "/catalogo");
    await page.getByText("No encontramos productos con esos filtros").waitFor();
    await page
      .locator('input[type="text"],input[type="search"]')
      .first()
      .fill("QA");
    await page.getByText("QA modelo 0", { exact: true }).waitFor();
    for (let pageNumber = 1; pageNumber <= 4; pageNumber++)
      await page.getByRole("button", { name: "Siguiente" }).click();
    await page.getByText("QA modelo 100", { exact: true }).waitFor();
  } finally {
    await browser.close();
  }
}
