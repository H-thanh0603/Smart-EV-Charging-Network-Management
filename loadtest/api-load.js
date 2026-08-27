/**
 * k6 Load Test — API Endpoints
 *
 * Run: k6 run loadtest/api-load.js
 * Stages: ramp up → sustained load → spike → ramp down
 */
import http from "k6/http";
import { check, sleep, group } from "k6";
import { Rate, Trend, Counter } from "k6/metrics";

// Custom metrics
const errorRate = new Rate("errors");
const apiLatency = new Trend("api_latency", true);
const loginSuccess = new Counter("login_success");
const loginFail = new Counter("login_fail");

// Configuration
const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";
const TEST_EMAIL = __ENV.TEST_EMAIL || "test@vgreen.vn";
const TEST_PASSWORD = __ENV.TEST_PASSWORD || "Test@123456";

export const options = {
  stages: [
    { duration: "30s", target: 10 },   // Ramp up to 10 users
    { duration: "1m", target: 10 },     // Sustained load at 10
    { duration: "30s", target: 50 },    // Spike to 50 users
    { duration: "2m", target: 50 },     // Sustained spike
    { duration: "30s", target: 100 },   // Peak load
    { duration: "1m", target: 100 },    // Sustained peak
    { duration: "30s", target: 0 },     // Ramp down
  ],
  thresholds: {
    http_req_duration: ["p(95)<2000", "p(99)<5000"],
    http_req_failed: ["rate<0.1"],
    errors: ["rate<0.1"],
  },
};

function getToken() {
  const loginRes = http.post(
    `${BASE_URL}/api/auth/login`,
    JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD }),
    { headers: { "Content-Type": "application/json" } }
  );

  if (loginRes.status === 200) {
    const body = JSON.parse(loginRes.body);
    loginSuccess.add(1);
    return body.token;
  }
  loginFail.add(1);
  return null;
}

export default function () {
  group("Public API", () => {
    // Health check
    group("Health Check", () => {
      const healthRes = http.get(`${BASE_URL}/api/health`);
      check(healthRes, {
        "health status is 200": (r) => r.status === 200,
        "health response time < 500ms": (r) => r.timings.duration < 500,
      });
      apiLatency.add(healthRes.timings.duration);
      errorRate.add(healthRes.status !== 200);
    });

    // Station list
    group("List Stations", () => {
      const stationsRes = http.get(`${BASE_URL}/api/stations`);
      check(stationsRes, {
        "stations status is 200": (r) => r.status === 200,
        "stations response time < 2000ms": (r) => r.timings.duration < 2000,
        "stations has data": (r) => {
          const body = JSON.parse(r.body);
          return body.stations && Array.isArray(body.stations);
        },
      });
      apiLatency.add(stationsRes.timings.duration);
      errorRate.add(stationsRes.status !== 200);
    });
  });

  group("Authenticated API", () => {
    const token = getToken();
    if (!token) return;

    const authHeaders = {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    };

    // Wallet
    group("Get Wallet", () => {
      const walletRes = http.get(`${BASE_URL}/api/wallet`, authHeaders);
      check(walletRes, {
        "wallet status is 200": (r) => r.status === 200,
        "wallet response time < 1000ms": (r) => r.timings.duration < 1000,
      });
      apiLatency.add(walletRes.timings.duration);
      errorRate.add(walletRes.status !== 200);
    });

    // Sessions
    group("List Sessions", () => {
      const sessionsRes = http.get(`${BASE_URL}/api/sessions`, authHeaders);
      check(sessionsRes, {
        "sessions status is 200": (r) => r.status === 200,
      });
      apiLatency.add(sessionsRes.timings.duration);
      errorRate.add(sessionsRes.status !== 200);
    });

    // Loyalty
    group("Get Loyalty", () => {
      const loyaltyRes = http.get(`${BASE_URL}/api/loyalty`, authHeaders);
      check(loyaltyRes, {
        "loyalty status is 200": (r) => r.status === 200,
      });
      apiLatency.add(loyaltyRes.timings.duration);
      errorRate.add(loyaltyRes.status !== 200);
    });

    // Notifications
    group("Get Notifications", () => {
      const notifRes = http.get(`${BASE_URL}/api/notifications`, authHeaders);
      check(notifRes, {
        "notifications status is 200": (r) => r.status === 200,
      });
      apiLatency.add(notifRes.timings.duration);
      errorRate.add(notifRes.status !== 200);
    });
  });

  group("Rate Limiting", () => {
    // Rapid requests to test rate limiting
    for (let i = 0; i < 5; i++) {
      const res = http.get(`${BASE_URL}/api/stations`);
      check(res, {
        "rate limit response is valid": (r) => r.status === 200 || r.status === 429,
      });
    }
  });

  sleep(1);
}

export function handleSummary(data) {
  return {
    "loadtest/summary.json": JSON.stringify(data, null, 2),
    stdout: textSummary(data, { indent: " ", enableColors: true }),
  };
}

function textSummary(data, options) {
  // Simple text summary
  const lines = [];
  lines.push("=== k6 Load Test Summary ===");
  lines.push(`Total Requests: ${data.metrics.http_reqs?.values?.count || 0}`);
  lines.push(`Failed Requests: ${data.metrics.http_req_failed?.values?.rate || 0}`);
  lines.push(`Avg Response Time: ${data.metrics.http_req_duration?.values?.avg?.toFixed(0) || 0}ms`);
  lines.push(`p95 Response Time: ${data.metrics.http_req_duration?.values?.["p(95)"]?.toFixed(0) || 0}ms`);
  lines.push(`p99 Response Time: ${data.metrics.http_req_duration?.values?.["p(99)"]?.toFixed(0) || 0}ms`);
  lines.push(`Error Rate: ${((data.metrics.errors?.values?.rate || 0) * 100).toFixed(2)}%`);
  return lines.join("\n");
}
