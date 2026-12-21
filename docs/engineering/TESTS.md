# Testing Documentation

## 1. Overview

TokenPilot uses automated tests to verify its cost calculations, workload validation, API behaviour, and optimization logic.

The project uses Node.js's built-in test runner with JavaScript test files that import the TypeScript application modules.

Testing focuses on calculation accuracy, input validation, optimization eligibility, and preventing incorrect or misleading savings estimates.

## 2. Testing Tools

| Tool | Purpose |
|---|---|
| Node.js Test Runner | Execute automated tests |
| TypeScript | Static type checking |
| ESLint | Code quality and lint checks |
| Next.js | Application build verification |

## 3. Running Tests

Install project dependencies:

```bash
npm install
```

Run the automated test suite:

```bash
npm test
```

Run tests in watch mode:

```bash
npm run test:watch
```

Run lint checks:

```bash
npm run lint
```

Run TypeScript type checking:

```bash
npm run typecheck
```

Generate Next.js types:

```bash
npx next typegen
```

Build the application:

```bash
npm run build
```

## 4. Automated Test Coverage

The automated tests cover the following areas:

### 4.1 Cost Calculation

- Monthly input and output token cost calculations.
- Decimal precision and exact monetary arithmetic.
- Invalid and negative input handling.
- Safe handling of large numeric values.
- Portfolio-level cost aggregation.

### 4.2 Workload Validation and AI Intake

- Workload input validation.
- Structured AI intake response validation.
- Missing or invalid numeric values.
- API request validation.
- Request size and content-type restrictions.
- API error and timeout handling.
- Rate-limit behaviour.

### 4.3 Optimization Strategies

- Model cost optimization eligibility and calculations.
- Committed-capacity discount calculations.
- Prompt-caching calculations using observed cached-input tokens.
- Batch-processing eligibility and pricing.
- Intelligent-routing calculations using explicit traffic percentages.
- Unsupported and conditional pricing scenarios.

### 4.4 Combined Optimization Plan

- Sequential application of compatible optimization strategies.
- Prevention of incompatible strategy combinations.
- Exact calculation of incremental and total savings.
- Conditional baseline handling.
- Stale selection reconciliation.
- Preservation of valid user selections.
- Portfolio-level monthly and annual savings calculations.

## 5. Latest Verification Results

The latest verification was completed after implementing the combined optimization and shareable-plan features.

| Check | Result |
|---|---|
| Automated tests | 92 passed, 0 failed, 0 skipped |
| Test files | 7 |
| ESLint | Passed |
| Next.js type generation | Passed |
| TypeScript type checking | Passed |
| Git diff whitespace check | Passed |
| Webpack production build | Passed |
| Turbopack production build | Passed |

All 92 automated tests passed across 7 test files.

### 5.1 Test Runner Warnings

During test execution, Node.js displayed `MODULE_TYPELESS_PACKAGE_JSON` warnings for some TypeScript modules.

Node.js reparsed these modules as ES modules because their syntax indicated ES module usage, which may introduce a small performance overhead.

These warnings are informational and did not affect test execution or the reported test results.

The latest reported verification after completing the combined optimization milestone:

| Check | Result |
|---|---|
| Automated tests | 87 passed |
| Test files | 6 |
| ESLint | Passed |
| Next.js type generation | Passed |
| TypeScript type checking | Passed |
| Git diff whitespace check | Passed |
| Webpack production build | Passed |
| Next.js production build | Passed |

No failed or skipped tests were reported in the latest automated test run.

### 5.1 Test Runner Warnings

During the latest test execution, Node.js displayed `MODULE_TYPELESS_PACKAGE_JSON` warnings for some TypeScript modules.

Node.js reparsed these modules as ES modules because their syntax indicated ES module usage, which may introduce a small performance overhead.

These warnings did not affect test execution:

- Tests passed: 92
- Tests failed: 0
- Tests skipped: 0

The warnings are informational and do not indicate test failures.

## 6. Manual Verification

The application's optimization interfaces were also reviewed manually during development.

Manual checks included:

- Reviewing optimization options and their availability explanations.
- Checking conditional-pricing restrictions.
- Checking sequential savings breakdowns.
- Verifying that unavailable strategies cannot be selected.
- Reviewing the displayed assumptions and limitations.

The project does not currently use a dedicated React component testing framework. Therefore, the automated test results primarily represent application logic and API behaviour, rather than full browser-based end-to-end coverage.

## 7. Testing Limitations

- No dedicated browser automation or end-to-end testing suite is currently configured.
- React component behaviour is not covered by a dedicated component-testing framework.
- External provider pricing and contract eligibility cannot be guaranteed by automated tests.
- Actual model suitability, response quality, and production routing performance require separate real-world evaluation.

## 8. Conclusion

Testing is an important part of TokenPilot's development process. Automated tests help verify calculation correctness, validation rules, optimization eligibility, and compatibility between optimization strategies.

The application also undergoes linting, type checking, and production build verification to reduce potential implementation errors before deployment.