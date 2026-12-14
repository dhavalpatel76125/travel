// Server-only: loads the live network (stops, buses, timings, fares, settings) from the database.
import "server-only";
import { cache } from "react";
import { db, isDbConfigured } from "./db.js";
import { buildNetwork } from "./trips.js";
import { DEFAULT_NETWORK } from "./config.js";

function missingTable(error) {
  // 42P01 = Postgres "relation does not exist"; PGRST205 = PostgREST "table not found in schema cache"
  return error && (error.code === "42P01" || error.code === "PGRST205" || /does not exist|schema cache/i.test(error.message ?? ""));
}

/**
 * The network for this request (deduplicated per request with React cache).
 * Falls back to DEFAULT_NETWORK when the database is not configured or the step-2 SQL has not been run yet
 * (net.source === "defaults" then). Other database errors are thrown.
 */
export const getNetwork = cache(async () => {
  if (!isDbConfigured()) return buildNetwork(DEFAULT_NETWORK, "defaults");
  const c = db();
  const [stops, buses, services, fares, settings] = await Promise.all([
    c.from("stops").select("code,name,lat,lng,sort,active"),
    c.from("buses").select("code,name,model,reg_no,layout,lower_rows,upper_rows,blocked,lower_extra,active"),
    c.from("services").select("code,bus_code,shift,stops,days,active"),
    c.from("fares").select("from_stop,to_stop,amount"),
    c.from("settings").select("data").eq("id", 1).maybeSingle(),
  ]);
  const results = [stops, buses, services, fares, settings];
  if (results.some((r) => missingTable(r.error))) return buildNetwork(DEFAULT_NETWORK, "defaults");
  const failed = results.find((r) => r.error);
  if (failed) throw new Error(failed.error.message);
  return buildNetwork(
    { stops: stops.data, buses: buses.data, services: services.data, fares: fares.data, settings: settings.data?.data },
    "db",
  );
});
