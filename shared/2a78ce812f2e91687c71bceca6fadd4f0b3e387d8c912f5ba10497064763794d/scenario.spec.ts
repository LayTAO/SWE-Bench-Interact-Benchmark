import { test, expect } from "@playwright/test"
import fs from "node:fs"
import path from "node:path"

const tolerance = 0.5 // CSS pixels
const checkpoints = [250, 500, 750]
const near = (actual: number, expected: number) =>
    Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance

test("calc division preserves divisors and lets a Motion box return to its origin", async ({ page }) => {
    const consoleErrors: string[] = []
    const pageErrors: string[] = []
    page.on("console", message => {
        if (message.type() === "error") consoleErrors.push(message.text())
    })
    page.on("pageerror", error => pageErrors.push(error.message))

    await page.goto("http://127.0.0.1:4173")
    await expect(page.locator("#oracle-ready")).toBeAttached()
    await page.locator("#rerun").click()
    await expect(page.locator("#rerun")).toHaveText("Re-run (1)")
    const observed = {
        variableDivision: await page.getByTestId("variable-division").textContent(),
        numericDivision: await page.getByTestId("numeric-division").textContent(),
        multiplication: await page.getByTestId("multiplication").textContent(),
    }
    const zeroDivisor = /\/\s*0(?:\D|$)/
    const divisionOK = !zeroDivisor.test(observed.variableDivision ?? "") &&
        !zeroDivisor.test(observed.numericDivision ?? "")

    await page.locator("#return-home").click()
    await page.waitForFunction(() => window.returnFixture?.ready)
    const samples = await page.evaluate(async () => {
        const fixture = window.returnFixture!
        const samples = []
        for (let frame = 0; frame <= 60; frame++) {
            samples.push(await fixture.sample(Math.round(frame * 1000 / 60)))
        }
        return samples
    })
    const start = samples[0]
    const end = samples[samples.length - 1]
    const middle = samples.filter(sample => checkpoints.includes(sample.ms))
    const controlOK = samples.every(s => s.control.visible && near(s.control.dx, 100 * (1 - s.ms / 1000)))
    const triggerValid = start.ms === 0 && start.subject.visible && near(start.subject.dx, 100) &&
        end.ms === 1000 && middle.length === checkpoints.length
    const environmentValid = Object.values(observed).every(value => !!value?.trim()) &&
        pageErrors.length === 0 && controlOK
    const checks = {
        no_zero_divisor: divisionOK,
        intermediate_positions: middle.every(s => s.subject.visible && near(s.subject.dx, s.control.dx)),
        no_inline_nan: end.firstNaN === null,
        at_origin: end.subject.visible && near(end.subject.dx, 0),
    }
    const oraclePassed = environmentValid && triggerValid && Object.values(checks).every(Boolean)
    const results = process.env.MOTION_RESULTS_DIR || "/results"
    await page.screenshot({path: path.join(results, "patched-screenshot.png"), fullPage: true})
    const record = {
        schema_version: "1.1", instance_id: "motiondivision__motion-3232",
        mode: process.env.REPRO_VARIANT ?? "unknown", browser_version: page.context().browser()?.version(),
        environment_valid: environmentValid, trigger_valid: triggerValid, oracle_passed: oraclePassed,
        observed, checks, tolerance_css_px: tolerance, checkpoints_ms: checkpoints,
        numeric_control_valid: controlOK, first_nan: end.firstNaN, samples,
        console_errors: consoleErrors, page_errors: pageErrors,
    }
    fs.writeFileSync(path.join(results, "observation.json"), JSON.stringify(record, null, 2) + "\n")
    expect(environmentValid, "conversion outputs, page health and the 100 px linear control").toBe(true)
    expect(triggerValid, "a complete return from a measured 100 px starting position").toBe(true)

    if (process.env.REPRO_VARIANT === "buggy") {
        expect(checks.no_zero_divisor, "baseline should expose the original division error").toBe(false)
        expect(checks.intermediate_positions, "baseline should expose the visible position error").toBe(false)
        expect(checks.no_inline_nan, "baseline should expose NaN in a written transform").toBe(false)
    } else {
        for (const [name, passed] of Object.entries(checks)) {
            expect.soft(passed, name).toBe(true)
        }
    }
})
