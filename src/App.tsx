import { useCallback, useEffect, useState } from 'react'
import { evaluateDecision } from './api'
import { parseVerdictResponse, type VerdictResponse } from './types'
import './App.css'

const EXAMPLE_BAD_CONFIG = `{
  "public_access": true,
  "encryption": false,
  "bucket_policy": "public_read",
  "block_public_acls": false
}`

const EXAMPLE_SAFE_CONFIG = `{
  "public_access": false,
  "encryption": true,
  "bucket_policy": "private",
  "block_public_acls": true,
  "mfa_delete": "enabled"
}`

const DEBOUNCE_MS = 900

export default function App() {
  const [input, setInput] = useState('')
  const [result, setResult] = useState<VerdictResponse | null>(null)
  const [rawResponse, setRawResponse] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [overrideAcknowledged, setOverrideAcknowledged] = useState(false)

  const runEvaluation = useCallback(async (value: string) => {
    const trimmed = value.trim()
    if (!trimmed) {
      setResult(null)
      setRawResponse(null)
      setError(null)
      return
    }
    setLoading(true)
    setError(null)
    setRawResponse(null)
    setResult(null)
    try {
      const content = await evaluateDecision(trimmed)
      setRawResponse(content)
      const parsed = parseVerdictResponse(content)
      setResult(parsed)
      if (!parsed) setError('Agent did not return valid verdict JSON.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Evaluation failed.')
      setResult(null)
      setRawResponse(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!input.trim()) {
      setResult(null)
      setRawResponse(null)
      setError(null)
      return
    }
    const t = setTimeout(() => runEvaluation(input), DEBOUNCE_MS)
    return () => clearTimeout(t)
  }, [input, runEvaluation])

  const loadExample = (config: string) => {
    setInput(config)
    setOverrideAcknowledged(false)
  }

  return (
    <div className="refusal-engine">
      <header className="header">
        <h1 className="title">The Refusal Engine</h1>
        <p className="subtitle">
          Decision intelligence — prevents bad decisions before execution using
          retrieved historical failure cases. Powered by Algolia Agent Studio.
        </p>
      </header>

      <section className="input-section">
        <label className="label">Configuration or decision input</label>
        <textarea
          className="input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder='Paste JSON config, e.g. { "public_access": true, "encryption": false }'
          rows={8}
          spellCheck={false}
        />
        <div className="example-buttons">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => loadExample(EXAMPLE_BAD_CONFIG)}
          >
            Load example — bad config
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => loadExample(EXAMPLE_SAFE_CONFIG)}
          >
            Load example — safe config
          </button>
        </div>
      </section>

      {loading && (
        <div className="status status-loading">
          Evaluating against historical failure cases (Algolia)…
        </div>
      )}

      {error && !loading && (
        <div className="status status-error" role="alert">
          {error}
        </div>
      )}

      {result && !loading && (
        <>
          <section
            className={`verdict-banner verdict-${result.verdict.toLowerCase()}`}
            aria-live="polite"
          >
            <span className="verdict-icon">
              {result.verdict === 'SAFE' && '✅'}
              {result.verdict === 'RISKY' && '⚠️'}
              {result.verdict === 'REFUSED' && '🚫'}
            </span>
            <div className="verdict-content">
              <strong className="verdict-label">{result.verdict}</strong>
              <span className="verdict-confidence">
                Confidence: {result.confidence}
              </span>
              <p className="verdict-summary">{result.summary}</p>
            </div>
          </section>

          <section className="evidence-section">
            <h2 className="evidence-title">Evidence</h2>
            <p className="reasoning">{result.reasoning}</p>

            {result.matched_cases.length > 0 && (
              <div className="matched-cases">
                <h3 className="evidence-subtitle">Matched historical cases</h3>
                <ul className="case-list">
                  {result.matched_cases.map((c) => (
                    <li key={c.id} className="case-item">
                      <span className="case-id">{c.id}</span>
                      <span className="case-title">{c.title}</span>
                      <span className="case-severity">{c.severity}</span>
                      <span className="case-impact">{c.impact}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {result.recommended_fixes.length > 0 && (
              <div className="recommended-fixes">
                <h3 className="evidence-subtitle">Recommended fixes</h3>
                <ul className="fix-list">
                  {result.recommended_fixes.map((fix, i) => (
                    <li key={i}>{fix}</li>
                  ))}
                </ul>
              </div>
            )}

            {(result.verdict === 'RISKY' || result.verdict === 'REFUSED') && (
              <div className="override-area">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setOverrideAcknowledged(true)}
                >
                  Override anyway
                </button>
                {overrideAcknowledged && (
                  <p className="override-note">
                    Override acknowledged. Proceed only if you accept the risk.
                  </p>
                )}
              </div>
            )}
          </section>
        </>
      )}

      {rawResponse && (
        <details className="raw-details" open={!!error}>
          <summary>Raw agent response</summary>
          <pre className="raw-pre">{rawResponse}</pre>
        </details>
      )}
    </div>
  )
}
