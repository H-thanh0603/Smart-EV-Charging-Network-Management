/**
 * k6 Stress Test — Spike Testing
 *
 * Tests how the system handles sudden traffic spikes
 * Run: k6 run loadtest/stress-test.js
 */
import http from "k6/http";
import { check, sleep } from "k6";
import { Rate, Trend } from "k6/metrics";

const errorRate = new Rate("errors");
const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";

export const options = {
  scenarios: {
    // Scenario 1: Normal traffic with sudden spike
    spike: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "10s", target: 10 },   // Normal load
        { duration: "5s", target: 200 },    // Spike!
        { duration: "30s", target: 200 },   // Sustain spike
        { duration: "5s", target: 10 },     // Recovery
        { duration: "30s", target: 10 },    // Normal again
        { duration: "10s", target: 0 },     // Cool down
      ],
    },
  },
  thresholds: {
    http_req_duration: ["p(95)<3000"],
    http_req_failed: ["rate<0.15"],
  },
};

export default function () {
  // Mixed workload during spike
  const endpoints = [
    "/api/health",
    "/api/stations",
    "/api/health/ready",
  ];

  const endpoint = endpoints[Math.floor(Math.random() * endpoints.length)];
  const res = http.get(`${BASE_URL}${endpoint}`);

  check(res, {
    "status is 200 or 429": (r) => r.status === 200 || r.status === 429,
    "response time < 5s": (r) => r.timings.duration < 5000,
  });

  errorRate.add(res.status !== 200 && res.status !== 429);

  sleep(0.1);
}
