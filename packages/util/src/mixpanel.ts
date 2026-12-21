import * as DateUtil from "./date";
import * as Http from "./http";
import * as Json from "./json";
import * as Logger from "./logger";
import * as R from "./runtypes";

type ListEventsParams = {
  whereProperties: Record<string, string>;
  fromDate: Date;
  toDate: Date;
};

export async function runScript<T>(
  bearerToken: string,
  projectId: string,
  script: string,
  runtype: R.Runtype.Core<T>,
): Promise<T[]> {
  const queryParams: Record<string, string | undefined> = {
    project_id: projectId,
  };

  const res = await Http.post(
    "https://eu.mixpanel.com/api/query/jql",
    R.Array(runtype),
    {
      queryParams,
      headers: {
        Accept: "application/json",
        authorization: `Basic ${bearerToken}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: `script=${encodeURIComponent(script.replace(/[\n\r]/g, ""))}`,
    },
  );

  return res;
}

/** Non-JQL Query API probe: top event names over the last 31 days. */
export async function listTopEventNames(
  bearerToken: string,
  projectId: string,
  limit = 20,
): Promise<string[]> {
  return await Http.get(
    "https://eu.mixpanel.com/api/query/events/names",
    R.Array(R.String),
    {
      queryParams: {
        project_id: projectId,
        type: "general",
        limit: String(limit),
      },
      headers: {
        Accept: "application/json",
        authorization: `Basic ${bearerToken}`,
      },
    },
  );
}

/** Top values for an event property. */
export async function listTopEventPropertyValues(
  bearerToken: string,
  projectId: string,
  eventName: string,
  propertyName: string,
  limit = 100,
): Promise<string[]> {
  return await Http.get(
    "https://eu.mixpanel.com/api/query/events/properties/values",
    R.Array(R.String),
    {
      queryParams: {
        project_id: projectId,
        event: eventName,
        name: propertyName,
        limit: String(limit),
      },
      headers: {
        Accept: "application/json",
        authorization: `Basic ${bearerToken}`,
      },
    },
  );
}

const INSIGHTS_API_VERSION = "2026-10-23.beta";

export type InsightsQueryRequest = {
  metrics: Array<Record<string, unknown>>;
  time: Record<string, unknown>;
  filters?: Array<Record<string, unknown>>;
  breakdowns?: Array<Record<string, unknown>>;
};

/** Custom Insights Query API (beta) — preferred replacement for JQL aggregations. */
export async function queryInsights(
  bearerToken: string,
  projectId: string,
  body: InsightsQueryRequest,
): Promise<unknown> {
  return await Http.post(
    "https://eu.mixpanel.com/api/query/insights/query",
    R.Unknown,
    {
      queryParams: {
        project_id: projectId,
      },
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        authorization: `Basic ${bearerToken}`,
        "Mixpanel-Version": INSIGHTS_API_VERSION,
      },
      body,
    },
  );
}

export type ExportedEvent = {
  event: string;
  properties: Record<string, unknown>;
};

type ExportEventsParams = {
  fromDate: Date;
  toDate: Date;
  /** Mixpanel segmentation expression, e.g. `properties["source"] == "portal_v2"`. */
  where?: string;
  /** Event names to include. */
  eventNames?: string[];
};

/**
 * Raw Event Export API — one JSON object per line.
 * Prefer this when Insights `$all_events` can't break down sparse properties.
 */
export async function exportEvents(
  bearerToken: string,
  projectId: string,
  params: ExportEventsParams,
): Promise<ExportedEvent[]> {
  const text = await Http.get(
    "https://data-eu.mixpanel.com/api/2.0/export",
    R.String,
    {
      queryParams: {
        project_id: projectId,
        from_date: DateUtil.format(params.fromDate, "yyyy-MM-dd"),
        to_date: DateUtil.format(params.toDate, "yyyy-MM-dd"),
        time_in_ms: "true",
        where: params.where,
        event: params.eventNames
          ? JSON.stringify(params.eventNames)
          : undefined,
      },
      headers: {
        Accept: "text/plain",
        authorization: `Basic ${bearerToken}`,
      },
      responseAsText: true,
    },
  );

  const eventRuntype = R.Object({
    event: R.String,
    properties: R.Record(R.String, R.Unknown),
  });

  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => R.assertType(eventRuntype, JSON.parse(line)));
}

export async function listEvents<T>(
  bearerToken: string,
  projectId: string,
  eventNames: string[],
  runtype: R.Runtype.Core<T>,
  params: Partial<ListEventsParams> = {},
): Promise<T[]> {
  const fromDate = DateUtil.format(
    params.fromDate || DateUtil.subDays(new Date(), 1),
    "yyyy-MM-dd",
  );
  const toDate = DateUtil.format(params.toDate || new Date(), "yyyy-MM-dd");

  const whereArray = Object.entries(params.whereProperties || {});
  const filterStatement = whereArray.length
    ? `.filter(event => ${whereArray
        .map(([key, value]) => `event.properties['${key}'] === '${value}'`)
        .join(").filter(event => ")})`
    : ""; // Each property being filtered must be in it's own filter function

  const script = `
      function main() {
        return Events({
          from_date: '${fromDate}',
          to_date: '${toDate}',
          event_selectors: [${eventNames
            .map((selector) => `{event: '${selector}'}`)
            .join(",")}]
        })
        ${filterStatement}
      }
`;

  return await runScript(bearerToken, projectId, script, runtype);
}

export async function listProfile<T>(
  bearerToken: string,
  projectId: string,
  runtype: R.Runtype.Core<T>,
  distinctId: string,
): Promise<T | null> {
  const base64EncodedBearerToken = Buffer.from(bearerToken).toString("base64");
  const queryParams: Record<string, string | undefined> = {
    project_id: projectId,
  };

  const res = await Http.post(
    "https://eu.mixpanel.com/api/query/engage",
    R.String,
    {
      queryParams,
      headers: {
        authorization: `Basic ${base64EncodedBearerToken}`,
      },
      responseAsText: true,
      body: JSON.stringify({
        distinct_id: distinctId,
      }),
    },
  );

  const parsedRes = Json.parse(res, R.Object({ results: R.Array(runtype) }));

  Logger.info("Mixpanel profile response:", res);

  return parsedRes.results[0] || null;
}
