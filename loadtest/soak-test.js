/**
 * k6 Soak Test — Long Duration Stability
 *
 * Run: k6 run loadtest/soak-test.js
 * Duration: ~30 minutes
 */
import http from "k6/http";
import { check, sleep } from "k6";
import { Rate, Trend, Counter } from "k6/metrics";

const errorRate = new Rate("errors");
const memoryLeak = new Trend("memory_usage");
const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";

export const options = {
  stages: [
    { duration: "2m", target: 20 },    // Ramp up
    { duration: "25m", target: 20 },   // Sustained load
    { duration: "2m", target: 0 },     // Ramp down
  ],
  thresholds: {
    http_req_duration: ["p(95)<2000"],
    http_req_failed: ["rate<0.05"],
  },
};

export default function () {
  // Realistic user journey
  group("User Journey", () => {
    // 1. Health check
    const health = http.get(`${BASE_URL}/api/health`);
    check(health, { "health ok": (r) => r.status === 200 });

    // 2. Browse stations
    const stations = http.get(`${BASE_URL}/api/stations`);
    check(stations, { "stations ok": (r) => r.status === 200 });

    // 3. Get station details (random)
    if (stations.status === 200) {
      const body = JSON.parse(stations.body);
      if (body.stations && body.stations.length > 0) {
        const station = body.stations[Math.floor(Math.random() * body.stations.length)];
        const detail = http.get(`${BASE_URL}/api/stations/${station.id}`);
        check(detail, { "station detail ok": (r) => r.status === 200 });
      }
    }

    // 4. Login
    const loginRes = http.post(
      `${BASE_URL}/api/auth/login`,
      JSON.stringify({
        email: `user${Math.floor(Math.random() * 100)}@vgreen.vn`,
        password: "Test@123456",
      }),
      { headers: { "Content-Type": "application/json" } }
    );
    // Most will fail (wrong user), that's OK

    errorRate.add(health.status !== 200);
  });

  sleep(Math.random() * 3 + 1); // Random sleep 1-4s
}
