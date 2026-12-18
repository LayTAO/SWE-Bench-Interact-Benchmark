import { useState } from "react"
import { createRoot } from "react-dom/client"
import { animate } from "subject-animate"
import { complex } from "subject-complex"
import { motion } from "subject-motion"

type NaNEvent = { ms: number; value: string }
type Reading = { dx: number; visible: boolean; inline: string; computed: string }
type ReturnSample = { ms: number; subject: Reading; control: Reading; firstNaN: NaNEvent | null }

declare global {
    interface Window {
        returnFixture?: { ready: boolean; sample(ms: number): Promise<ReturnSample> }
    }
}

const values = [
    ["variable-division", "calc(var(--spacing) / 5)"],
    ["numeric-division", "calc(20% + 200px / 2)"],
    ["multiplication", "calc(20% + 200px * 2)"],
] as const

function measure(box: HTMLElement, origin: HTMLElement): Reading {
    const rect = box.getBoundingClientRect()
    return {
        dx: rect.left - origin.getBoundingClientRect().left,
        visible: rect.width > 0 && rect.height > 0 && box.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
        inline: box.style.transform,
        computed: getComputedStyle(box).transform,
    }
}

function startReturn() {
    const subject = document.getElementById("subject-box")!
    const control = document.getElementById("control-box")!
    const subjectOrigin = document.getElementById("subject-origin")!
    const controlOrigin = document.getElementById("control-origin")!
    let currentMs = 0
    let firstNaN: NaNEvent | null = null
    const previousStyle = document.createElement("span")
    function observeTransform(value: string) {
        if (firstNaN === null && /NaN/i.test(value)) firstNaN = { ms: currentMs, value }
    }
    function observeWrites(records: MutationRecord[]) {
        for (const record of records) {
            previousStyle.style.cssText = record.oldValue ?? ""
            observeTransform(previousStyle.style.transform)
        }
        observeTransform(subject.style.transform)
    }
    const observer = new MutationObserver(observeWrites)
    observer.observe(subject, { attributes: true, attributeFilter: ["style"], attributeOldValue: true })
    observeTransform(subject.style.transform)

    const options = { duration: 1, ease: "linear", autoplay: false } as const
    const moves = [
        animate(subject, { x: ["var(--offset)", 0] }, options),
        animate(control, { x: [100, 0] }, options),
    ]
    moves.forEach(move => move.pause())
    window.returnFixture = {
        ready: true,
        async sample(ms) {
            currentMs = ms
            moves.forEach(move => { move.time = ms / 1000 })
            // Motion must render the sought keyframe before reading DOM style and geometry.
            await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
            observeWrites(observer.takeRecords())
            if (ms === 1000) observer.disconnect()
            return { ms, subject: measure(subject, subjectOrigin), control: measure(control, controlOrigin), firstNaN }
        },
    }
}

function App() {
    const [runs, setRuns] = useState(0)
    const [returnStarted, setReturnStarted] = useState(false)
    return (
        <main style={{ padding: 24, fontFamily: "sans-serif" }}>
            <style>{`
                .lane { --spacing-variable: 200px; --offset: calc(0% + var(--spacing-variable) / 2);
                    position: relative; width: 142px; height: 28px; margin: 4px 0 16px; }
                .box, .origin { position: absolute; top: 0; left: 0; box-sizing: border-box;
                    width: 24px; height: 24px; border-radius: 4px; }
                .origin { border: 1px dashed #52616c; }
                .box { background: #387a99; }
            `}</style>
            <span id="oracle-ready" />
            <h1>CSS calc division transition</h1>
            <button id="rerun" onClick={() => setRuns(value => value + 1)}>Re-run ({runs})</button>
            <ul>{values.map(([id, value]) => <li key={id} data-testid={id}>{complex.getAnimatableNone(value)}</li>)}</ul>
            <button id="return-home" disabled={returnStarted} onClick={() => { startReturn(); setReturnStarted(true) }}>Return to origin</button>
            {(["subject", "control"] as const).map(id => (
                <section key={id}>
                    <span>{id === "subject" ? "CSS division" : "100 px control"}</span>
                    <div className="lane">
                        <span id={id + "-origin"} className="origin" />
                        {/* onUpdate selects Motion's JS renderer so its written transforms can be observed. */}
                        <motion.div id={id + "-box"} className="box"
                            initial={{ x: id === "subject" ? "var(--offset)" : 100 }} onUpdate={() => {}} />
                    </div>
                </section>
            ))}
        </main>
    )
}

createRoot(document.getElementById("root")!).render(<App />)
