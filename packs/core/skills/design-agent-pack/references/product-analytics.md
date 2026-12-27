# Example pack for product analytics

The first scenario is "Show where the sign-up funnel dropped last week and propose a hypothesis". The result contains the funnel steps and volumes, the transition with the largest drop relative to a comparable period, the data limitations and a hypothesis to test.

| Component | What it covers in the scenario |
| --- | --- |
| `skills/analyze-funnel/SKILL.md` | Defines the steps and denominators, picks a comparable period, takes the sample size into account and produces the report. |
| `skills/analyze-funnel/references/metrics.md` | Holds event definitions, segmentation rules and calculation examples. |
| MCP Tool `get_funnel` | Reads aggregates. Takes the funnel identifier, the period, the time zone and, if needed, a segment filter. Returns the numbers per step, the filters applied and flags of an incomplete period. |

The tool's names and schema are illustrative. When implementing, check that the existing analytics server returns data for comparison. For example, if the response does not include the comparison period, call the tool again with the same filters and the corresponding dates.

If a separate scenario of writing to the backlog is needed, add a narrow tool `create_backlog_item`. The agent builds a draft from the report and creates the task after authorization to write to the specific project. The tool returns an identifier and a link. For retries use the idempotency the tracker supports, or first check whether the task has been created.

## Checks on test data

- The skill is selected by a request about a funnel. The tool receives the expected funnel identifier, periods and filters. The report shows the conversion denominators and ties the hypothesis to an observation.
- With an incomplete period or no baseline period the report notes the limitation and omits the conclusion about the trend.
- A request for analysis ends with a report. If the user additionally asked for a write and the tracker is unavailable or refused it, the agent returns the draft without an identifier of a created task.
