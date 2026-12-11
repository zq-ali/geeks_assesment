# AI Usage Log

## Overview

I used AI as a coding assistant during this assessment to review the supplied starter files, explore implementation approaches, implement the dashboard, troubleshoot the live Wikimedia connection, refine AI-generated insights, and add automated tests.

The following examples document how I used AI, which suggestions were retained, and where the proposed solutions required corrections or improvements.

## Examples of AI Usage

| What I asked | What was kept | What was changed or rejected and why |
| --- | --- | --- |
| Can we add a repeatable end-to-end UI test? | Playwright with TypeScript was selected because it fit the existing frontend tooling. The test verifies that replayed edits reach the dashboard, the wiki filter updates both panels, and the top-page links point to the selected wiki. | Following the initial one-off browser check, I requested a repeatable automated test to be included in the repository. The Playwright test uses the bundled replay fixture and disables OpenAI, allowing reviewers to run it offline without an API key. |
| How should the application handle the supplied replay fixture? | Handling malformed rows, normalizing timestamps, and deduplicating event identities. | The initial implementation replayed events at 15 times their recorded speed. This approach was replaced with the original recorded pace to preserve the accuracy and meaning of the one-minute and five-minute rolling statistics. |
| Which LLM provider should generate the pulse summaries and vandalism flags? | I selected OpenAI as the LLM provider, with API credentials managed through server-side environment variables. | A single periodic request was chosen to support both AI features, with a limited number of candidate edits per request to control API costs and reduce unnecessary requests. |
| Why was the live Wikimedia stream connection failing? | I requested verification of the Wikimedia connection first. The existing stream endpoint, explicit request headers, and retry mechanism were retained. | HTTPX returned HTTP 403 responses even when using only the explicit request headers. Python's standard-library HTTP client successfully connected using those headers. The implementation was switched to the standard-library client, with blocking reads running in a separate thread to avoid blocking the asynchronous backend. |
| Do the AI-generated summaries and vandalism flags meet the assessment requirements? | Browser testing with synthetic edits demonstrated that a suspicious edit was flagged with a specific reason while a routine edit remained unflagged. | The initial AI-generated pulse incorrectly attributed the overall edit rate across all wikis to Wikidata. The prompt was refined to generate concise summaries using five-minute page rankings and to reserve candidate edit comments specifically for vandalism assessment. |

## Where AI Was Wrong

One notable issue was the incorrect attribution of the overall edit rate to Wikidata in the generated pulse summary.

Although the response appeared reasonable, it was not supported by the underlying statistics. The prompt was subsequently refined to ground summaries in the available page rankings rather than allowing unsupported associations between global metrics and individual wikis.

Another issue was the initial accelerated replay implementation, which distorted the meaning of time-based statistics. Preserving the original event timing provided a more representative offline testing environment.

These examples highlighted the importance of validating AI-generated implementations and outputs against the actual application requirements rather than accepting them at face value.

## My Personal Involvement

Throughout the implementation, I personally tested the dashboard output multiple times and reviewed its behavior against the assessment requirements.

I reviewed the live pulse summaries and raised concerns about why vandalism flags were not visible in the live feed. This helped guide further investigation and verification of the AI features.

I also requested a repeatable end-to-end test rather than relying solely on one-off browser checks, so that the application could be tested consistently by reviewers without requiring a live connection or an OpenAI API key.

My manual testing and review were kept separate from the AI assistant's automated verification.

## What I Chose Not to Use AI For

I deliberately kept the following responsibilities under my direct control:

- Selecting the LLM provider.
- Configuring API credentials and managing sensitive environment variables.
- Manually testing and reviewing the dashboard output.
- Managing Git operations, including staging changes, creating commits, and pushing code to the remote repository.
- Managing repository permissions and reviewer access.
- Submitting the assessment.

I chose not to delegate Git commits or code pushes to AI because I wanted to retain control over what enters the repository and maintain ownership of the project's commit history.

While AI assisted with implementation, troubleshooting, and automated testing, credential management, manual verification, version control, and repository publication remained my responsibility.

## Reflection

AI was useful in accelerating implementation, exploring alternative approaches, troubleshooting integration issues, and improving test coverage. However, its initial suggestions and generated outputs were not always correct or appropriate for the requirements.

The experience reinforced the importance of verifying AI-generated solutions against actual application behavior, particularly when dealing with real-time statistics, external service integrations, and LLM-generated insights.

I treated AI as an engineering assistant rather than a substitute for technical judgment, manual verification, and ownership of the final deliverable.
