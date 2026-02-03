export type Verdict = 'SAFE' | 'RISKY' | 'REFUSED';

export interface MatchedCase {
  id: string;
  title: string;
  severity: string;
  impact: string;
}

export interface VerdictResponse {
  verdict: Verdict;
  confidence: string;
  summary: string;
  matched_cases: MatchedCase[];
  reasoning: string;
  recommended_fixes: string[];
}

/** Extract the first top-level JSON object by matching braces (handles } inside strings roughly). */
function extractJsonObject(s: string): string | null {
  const start = s.indexOf('{');
  if (start === -1) return null;
  let depth = 0;
  let inString = false;
  let escape = false;
  let quote = '';
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (c === '\\' && inString) {
      escape = true;
      continue;
    }
    if (!inString) {
      if (c === '"' || c === "'") {
        inString = true;
        quote = c;
        continue;
      }
      if (c === '{') depth++;
      if (c === '}') {
        depth--;
        if (depth === 0) return s.slice(start, i + 1);
      }
      continue;
    }
    if (c === quote) inString = false;
  }
  return null;
}

export function parseVerdictResponse(text: string): VerdictResponse | null {
  try {
    let trimmed = text.trim();
    // Strip markdown code fence if present
    const codeFence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (codeFence) trimmed = codeFence[1].trim();
    const jsonStr = extractJsonObject(trimmed);
    if (!jsonStr) return null;
    // Fix trailing commas (invalid in JSON but agents sometimes output them)
    const fixed = jsonStr.replace(/,(\s*[}\]])/g, '$1');
    const parsed = JSON.parse(fixed) as Record<string, unknown>;
    // Accept snake_case or camelCase; allow missing recommended_fixes / matched_cases
    const rawVerdict = (parsed.verdict ?? parsed.Verdict) as string | undefined;
    const verdict = rawVerdict ? String(rawVerdict).trim().toUpperCase() : '';
    const rawMatched = parsed.matched_cases ?? parsed.matchedCases;
    const rawFixes = parsed.recommended_fixes ?? parsed.recommendedFixes;
    const matchedCases = Array.isArray(rawMatched) ? rawMatched : [];
    const recommendedFixes = Array.isArray(rawFixes) ? rawFixes : [];
    if (!verdict || !['SAFE', 'RISKY', 'REFUSED'].includes(verdict)) {
      return null;
    }
    const normalizeCase = (c: unknown): MatchedCase => {
      const o = (c ?? {}) as Record<string, unknown>;
      return {
        id: String(o.id ?? ''),
        title: String(o.title ?? ''),
        severity: String(o.severity ?? ''),
        impact: String(o.impact ?? ''),
      };
    };
    return {
      verdict: verdict as Verdict,
      confidence: String(parsed.confidence ?? parsed.Confidence ?? ''),
      summary: String(parsed.summary ?? parsed.Summary ?? ''),
      matched_cases: matchedCases.map(normalizeCase),
      reasoning: String(parsed.reasoning ?? parsed.Reasoning ?? ''),
      recommended_fixes: recommendedFixes.map((f) => String(f)),
    };
  } catch {
    return null;
  }
}
