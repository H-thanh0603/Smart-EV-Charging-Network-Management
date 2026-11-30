import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMeterWh } from "../src/ocpp/handlers";

test("OCPP MeterValues mặc định là Wh", () => {
  const wh = parseMeterWh({ meterValue: [{ sampledValue: [{ value: "500", measurand: "Energy.Active.Import.Register" }] }] });
  assert.equal(wh, 500);
});

test("OCPP MeterValues chuẩn hoá kWh sang Wh", () => {
  const wh = parseMeterWh({ meterValue: [{ sampledValue: [{ value: "1.5", unit: "kWh", measurand: "Energy.Active.Import.Register" }] }] });
  assert.equal(wh, 1500);
});

test("OCPP MeterValues bỏ qua Power/SoC", () => {
  const wh = parseMeterWh({ meterValue: [{ sampledValue: [
    { value: "900", unit: "Wh", measurand: "Energy.Active.Import.Register" },
    { value: "52", unit: "kW", measurand: "Power.Active.Import" },
    { value: "80", unit: "Percent", measurand: "SoC" },
  ] }] });
  assert.equal(wh, 900);
});
