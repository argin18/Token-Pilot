"use client";

import { useState, type FormEvent } from "react";
import {
  calculateMonthlyCost,
  parseMonthlyCostInput,
  type MonthlyCostBreakdown,
  type MonthlyCostFormValues,
} from "@/lib/monthly-cost";

type NumberFieldProps = {
  id: keyof MonthlyCostFormValues;
  label: string;
  hint: string;
  value: string;
  step: string;
  inputMode: "numeric" | "decimal";
  prefix?: string;
  suffix?: string;
  onChange: (field: keyof MonthlyCostFormValues, value: string) => void;
};

const emptyValues: MonthlyCostFormValues = {
  inputTokens: "",
  outputTokens: "",
  inputPricePerMillion: "",
  outputPricePerMillion: "",
};

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 6,
});

function NumberField({
  id,
  label,
  hint,
  value,
  step,
  inputMode,
  prefix,
  suffix,
  onChange,
}: NumberFieldProps) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <p className="field-hint" id={`${id}-hint`}>
        {hint}
      </p>
      <div className="input-frame">
        {prefix ? <span className="input-prefix">{prefix}</span> : null}
        <input
          id={id}
          name={id}
          type="number"
          inputMode={inputMode}
          min="0"
          step={step}
          required
          value={value}
          aria-describedby={`${id}-hint`}
          onChange={(event) => onChange(id, event.currentTarget.value)}
        />
        {suffix ? <span className="input-suffix">{suffix}</span> : null}
      </div>
    </div>
  );
}

function formatCurrency(value: number): string {
  const normalizedValue = value === 0 ? 0 : value;
  if (normalizedValue > 0 && normalizedValue < 0.0000005) {
    return "<$0.000001";
  }

  return currencyFormatter.format(normalizedValue);
}

export default function MonthlyCostCalculator() {
  const [values, setValues] = useState<MonthlyCostFormValues>(emptyValues);
  const [result, setResult] = useState<MonthlyCostBreakdown | null>(null);
  const [formError, setFormError] = useState("");

  const handleValueChange = (
    field: keyof MonthlyCostFormValues,
    value: string,
  ) => {
    setValues((current) => ({ ...current, [field]: value }));
    setResult(null);
    setFormError("");
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");

    try {
      const parsedInput = parseMonthlyCostInput(values);
      setResult(calculateMonthlyCost(parsedInput));
    } catch (error) {
      if (error instanceof RangeError) {
        setResult(null);
        setFormError(error.message);
        return;
      }

      throw error;
    }
  };

  const handleReset = () => {
    setValues({ ...emptyValues });
    setResult(null);
    setFormError("");
  };

  const inputShare =
    result && result.totalCost > 0
      ? (result.inputCost / result.totalCost) * 100
      : 0;
  const outputShare =
    result && result.totalCost > 0
      ? (result.outputCost / result.totalCost) * 100
      : 0;

  return (
    <div className="app-shell" id="top">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <aside className="sidebar" aria-label="TokenPilot workspace">
        <a className="brand" href="#top" aria-label="TokenPilot home">
          <span className="brand-mark" aria-hidden="true">
            T
          </span>
          <span>tokenpilot</span>
        </a>

        <p className="sidebar-label">WORKSPACE</p>
        <nav className="workspace-nav" aria-label="Workspace navigation">
          <a className="nav-item is-active" href="#estimator" aria-current="page">
            <span className="nav-index">01</span>
            <span>Cost estimator</span>
          </a>
          <a className="nav-item" href="#method">
            <span className="nav-index">02</span>
            <span>Calculation notes</span>
          </a>
        </nav>

        <div className="sidebar-status">
          <span className="status-dot" aria-hidden="true" />
          <div>
            <p>LOCAL CALCULATION</p>
            <span>Your inputs stay in this page.</span>
          </div>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <p>LLM COST INTELLIGENCE</p>
          <div className="topbar-meta" aria-label="Current workspace settings">
            <span>Monthly view</span>
            <span className="meta-divider" aria-hidden="true" />
            <span>USD</span>
          </div>
        </header>

        <main className="page-main" id="main-content">
          <section className="page-intro" aria-labelledby="page-title">
            <div>
              <p className="eyebrow">
                <span className="eyebrow-mark" aria-hidden="true" />
                SPEND BASELINE / 01
              </p>
              <h1 id="page-title">Cost estimator</h1>
              <p className="page-summary">
                Turn monthly token volume into a clear, auditable spend baseline.
              </p>
            </div>
            <p className="intro-index" aria-hidden="true">
              <span>01</span> / 01
            </p>
          </section>

          <div className="tool-grid" id="estimator">
            <section className="form-panel" aria-labelledby="form-title">
              <div className="panel-heading">
                <div>
                  <p className="panel-kicker">YOUR WORKLOAD</p>
                  <h2 id="form-title">Add usage and rates</h2>
                </div>
                <span className="step-badge" aria-label="Step 1">01</span>
              </div>

              <form
                className="calculator-form"
                aria-labelledby="form-title"
                onSubmit={handleSubmit}
              >
                <fieldset className="field-group">
                  <legend>Monthly token volume</legend>
                  <div className="field-grid">
                    <NumberField
                      id="inputTokens"
                      label="Input tokens"
                      hint="Prompt and context tokens per month."
                      value={values.inputTokens}
                      step="1"
                      inputMode="numeric"
                      suffix="tokens"
                      onChange={handleValueChange}
                    />
                    <NumberField
                      id="outputTokens"
                      label="Output tokens"
                      hint="Generated completion tokens per month."
                      value={values.outputTokens}
                      step="1"
                      inputMode="numeric"
                      suffix="tokens"
                      onChange={handleValueChange}
                    />
                  </div>
                </fieldset>

                <fieldset className="field-group pricing-group">
                  <legend>Provider rates in USD</legend>
                  <div className="field-grid">
                    <NumberField
                      id="inputPricePerMillion"
                      label="Input price"
                      hint="Your provider's price per 1 million input tokens."
                      value={values.inputPricePerMillion}
                      step="any"
                      inputMode="decimal"
                      prefix="$"
                      suffix="/ 1M"
                      onChange={handleValueChange}
                    />
                    <NumberField
                      id="outputPricePerMillion"
                      label="Output price"
                      hint="Your provider's price per 1 million output tokens."
                      value={values.outputPricePerMillion}
                      step="any"
                      inputMode="decimal"
                      prefix="$"
                      suffix="/ 1M"
                      onChange={handleValueChange}
                    />
                  </div>
                </fieldset>

                {formError ? (
                  <p className="form-error" role="alert">
                    {formError}
                  </p>
                ) : null}

                <div className="form-actions">
                  <button className="calculate-button" type="submit">
                    Calculate monthly spend
                    <span aria-hidden="true">&#8594;</span>
                  </button>
                  <button
                    className="clear-button"
                    type="button"
                    onClick={handleReset}
                  >
                    Clear inputs
                  </button>
                </div>
              </form>
            </section>

            <aside className="result-panel" aria-labelledby="result-title">
              <div className="result-topline">
                <div>
                  <p className="result-kicker">ESTIMATE / USD</p>
                  <h2 id="result-title">Monthly spend</h2>
                </div>
                <span className="result-period">MONTHLY</span>
              </div>

              <output
                className="total-value"
                aria-live="polite"
                aria-atomic="true"
                aria-describedby="result-description"
              >
                {result ? formatCurrency(result.totalCost) : "Not calculated"}
              </output>
              <p className="result-description" id="result-description">
                {result
                  ? "Estimated cost at the usage and rates you entered."
                  : "Enter all four values to see your monthly estimate."}
              </p>

              <div className="result-divider" />
              <dl className="cost-breakdown">
                <div className="cost-row">
                  <dt>
                    <span className="legend-dot input-dot" aria-hidden="true" />
                    Input tokens
                  </dt>
                  <dd>{result ? formatCurrency(result.inputCost) : "--"}</dd>
                </div>
                <div className="cost-row">
                  <dt>
                    <span className="legend-dot output-dot" aria-hidden="true" />
                    Output tokens
                  </dt>
                  <dd>{result ? formatCurrency(result.outputCost) : "--"}</dd>
                </div>
              </dl>

              <div className="cost-bar" aria-hidden="true">
                <span
                  className="cost-bar-input"
                  style={{ width: `${inputShare}%` }}
                />
                <span
                  className="cost-bar-output"
                  style={{ width: `${outputShare}%` }}
                />
              </div>

              <p className="result-footnote">
                Based only on the values above. Discounts, caching, batching,
                retries, and taxes are not included.
              </p>
            </aside>
          </div>

          <section className="method-strip" id="method" aria-labelledby="method-title">
            <div className="method-heading">
              <p className="panel-kicker">TRANSPARENT BY DESIGN</p>
              <h2 id="method-title">Calculation notes</h2>
            </div>
            <div className="method-item">
              <span className="method-number">A</span>
              <div>
                <h3>One fixed formula</h3>
                <p>Monthly tokens / 1,000,000 x your price per million.</p>
              </div>
            </div>
            <div className="method-item">
              <span className="method-number">B</span>
              <div>
                <h3>Your rates, not ours</h3>
                <p>Enter current provider rates and confirm their source and billing unit.</p>
              </div>
            </div>
            <div className="method-item">
              <span className="method-number">C</span>
              <div>
                <h3>No hidden adjustments</h3>
                <p>No model defaults, savings assumptions, or live pricing lookups.</p>
              </div>
            </div>
          </section>

          <footer className="page-footer">
            <span>TOKENPILOT / ESTIMATOR 01</span>
            <span>LOCAL, DETERMINISTIC, TRACEABLE</span>
          </footer>
        </main>
      </div>
    </div>
  );
}