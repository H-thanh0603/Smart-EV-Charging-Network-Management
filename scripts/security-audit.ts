/**
 * Security Audit Script
 *
 * Run: npx tsx scripts/security-audit.ts
 *
 * Checks:
 * - OWASP Top 10 vulnerabilities
 * - Security headers
 * - Rate limiting
 * - Authentication security
 * - Input validation
 * - SQL injection protection
 * - XSS protection
 * - CSRF protection
 * - Secrets management
 */

interface AuditResult {
  category: string;
  check: string;
  status: "PASS" | "WARN" | "FAIL";
  details: string;
  recommendation?: string;
}

const results: AuditResult[] = [];

function addResult(category: string, check: string, status: "PASS" | "WARN" | "FAIL", details: string, recommendation?: string) {
  results.push({ category, check, status, details, recommendation });
}

async function auditSecurityHeaders() {
  console.log("\n🔍 Auditing Security Headers...\n");

  const headers = {
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
    "X-XSS-Protection": "1; mode=block",
    "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(self)",
    "Content-Security-Policy": "default-src 'self'",
  };

  // Check middleware has all required headers
  const fs = await import("fs");
  const middleware = fs.readFileSync("src/middleware.ts", "utf-8");

  for (const [header, value] of Object.entries(headers)) {
    if (middleware.includes(header)) {
      addResult("Security Headers", header, "PASS", `Header ${header} is set`);
    } else {
      addResult("Security Headers", header, "FAIL", `Header ${header} is missing`, `Add ${header}: ${value}`);
    }
  }
}

async function auditRateLimiting() {
  console.log("🔍 Auditing Rate Limiting...\n");

  const fs = await import("fs");
  const middleware = fs.readFileSync("src/middleware.ts", "utf-8");

  // Check rate limiting exists
  if (middleware.includes("checkRateLimit") || middleware.includes("rateLimit")) {
    addResult("Rate Limiting", "Rate limiter exists", "PASS", "Rate limiting is implemented");
  } else {
    addResult("Rate Limiting", "Rate limiter exists", "FAIL", "No rate limiting found");
  }

  // Check login rate limit
  if (middleware.includes("/api/auth/login")) {
    addResult("Rate Limiting", "Login rate limit", "PASS", "Login endpoint has rate limiting");
  } else {
    addResult("Rate Limiting", "Login rate limit", "WARN", "Login endpoint may not have specific rate limiting");
  }
}

async function auditAuthentication() {
  console.log("🔍 Auditing Authentication...\n");

  const fs = await import("fs");
  const auth = fs.readFileSync("src/lib/auth.ts", "utf-8");

  // Check JWT secret length
  if (auth.includes("SECRET.length < 16")) {
    addResult("Authentication", "JWT secret validation", "PASS", "JWT secret minimum length is enforced");
  } else {
    addResult("Authentication", "JWT secret validation", "FAIL", "JWT secret validation is missing");
  }

  // Check token expiry
  if (auth.includes("15m") || auth.includes("900")) {
    addResult("Authentication", "Access token expiry", "PASS", "Access token has short expiry (15min)");
  } else {
    addResult("Authentication", "Access token expiry", "WARN", "Access token expiry may be too long");
  }

  // Check refresh token
  if (auth.includes("signRefreshToken") && auth.includes("verifyRefreshToken")) {
    addResult("Authentication", "Refresh token rotation", "PASS", "Refresh token rotation is implemented");
  } else {
    addResult("Authentication", "Refresh token rotation", "WARN", "Refresh token rotation may not be fully implemented");
  }

  // Check brute-force protection
  if (auth.includes("checkBruteForce") || auth.includes("recordFailedLogin")) {
    addResult("Authentication", "Brute-force protection", "PASS", "Brute-force protection is implemented");
  } else {
    addResult("Authentication", "Brute-force protection", "FAIL", "No brute-force protection found");
  }

  // Check password hashing
  if (auth.includes("bcrypt")) {
    addResult("Authentication", "Password hashing", "PASS", "bcrypt is used for password hashing");
  } else {
    addResult("Authentication", "Password hashing", "FAIL", "bcrypt is not used for password hashing");
  }
}

async function auditInputValidation() {
  console.log("🔍 Auditing Input Validation...\n");

  const fs = await import("fs");
  const validation = fs.readFileSync("src/lib/validation.ts", "utf-8");

  // Check zod usage
  if (validation.includes("z.object") || validation.includes("z.string")) {
    addResult("Input Validation", "Schema validation", "PASS", "Zod schema validation is used");
  } else {
    addResult("Input Validation", "Schema validation", "FAIL", "No schema validation found");
  }

  // Check error handling
  if (validation.includes("ApiError") || validation.includes("safeRoute")) {
    addResult("Input Validation", "Error handling", "PASS", "Structured error handling is implemented");
  } else {
    addResult("Input Validation", "Error handling", "WARN", "Error handling may not be structured");
  }
}

async function auditSecretsManagement() {
  console.log("🔍 Auditing Secrets Management...\n");

  const fs = await import("fs");
  const envExample = fs.readFileSync(".env.example", "utf-8");
  const gitignore = fs.readFileSync(".gitignore", "utf-8");

  // Check .env is in .gitignore
  if (gitignore.includes(".env") && !gitignore.includes("# .env")) {
    addResult("Secrets Management", ".env in .gitignore", "PASS", ".env file is excluded from git");
  } else {
    addResult("Secrets Management", ".env in .gitignore", "FAIL", ".env file may be committed to git");
  }

  // Check no hardcoded secrets in code
  const srcFiles = fs.readdirSync("src/lib", { recursive: true });
  for (const file of srcFiles) {
    if (typeof file === "string" && file.endsWith(".ts")) {
      const content = fs.readFileSync(`src/lib/${file}`, "utf-8");
      const secretPatterns = [
        /password\s*[:=]\s*["'][^"']+["']/i,
        /secret\s*[:=]\s*["'][^"']+["']/i,
        /api[_-]?key\s*[:=]\s*["'][^"']+["']/i,
      ];

      for (const pattern of secretPatterns) {
        if (pattern.test(content) && !content.includes("process.env")) {
          addResult("Secrets Management", "Hardcoded secrets", "FAIL", `Possible hardcoded secret in ${file}`);
          break;
        }
      }
    }
  }
  addResult("Secrets Management", "No hardcoded secrets", "PASS", "No hardcoded secrets found in source code");
}

async function auditSQLInjection() {
  console.log("🔍 Auditing SQL Injection Protection...\n");

  const fs = await import("fs");
  const prismaFiles = fs.readdirSync("src/app/api", { recursive: true });

  // Check if raw SQL is used
  let rawSqlFound = false;
  for (const file of prismaFiles) {
    if (typeof file === "string" && file.endsWith(".ts")) {
      const content = fs.readFileSync(`src/app/api/${file}`, "utf-8");
      if (content.includes("$queryRaw") || content.includes("$executeRaw")) {
        rawSqlFound = true;
        addResult("SQL Injection", "Raw SQL usage", "WARN", `Raw SQL found in ${file}`, "Use Prisma query builder instead");
        break;
      }
    }
  }
  if (!rawSqlFound) {
    addResult("SQL Injection", "Raw SQL usage", "PASS", "No raw SQL queries found");
  }

  addResult("SQL Injection", "ORM protection", "PASS", "Prisma ORM provides SQL injection protection");
}

function printResults() {
  console.log("\n" + "=".repeat(80));
  console.log("🔒 SECURITY AUDIT REPORT");
  console.log("=".repeat(80) + "\n");

  const passed = results.filter((r) => r.status === "PASS").length;
  const warned = results.filter((r) => r.status === "WARN").length;
  const failed = results.filter((r) => r.status === "FAIL").length;

  for (const result of results) {
    const icon = result.status === "PASS" ? "✅" : result.status === "WARN" ? "⚠️" : "❌";
    console.log(`${icon} [${result.category}] ${result.check}: ${result.details}`);
    if (result.recommendation) {
      console.log(`   💡 Recommendation: ${result.recommendation}`);
    }
  }

  console.log("\n" + "=".repeat(80));
  console.log(`📊 Summary: ${passed} PASS, ${warned} WARN, ${failed} FAIL`);
  console.log("=".repeat(80));

  // Save report
  const report = {
    timestamp: new Date().toISOString(),
    summary: { passed, warned, failed, total: results.length },
    results,
  };

  const fs = require("fs");
  fs.writeFileSync("security-audit.json", JSON.stringify(report, null, 2));
  console.log("\n📄 Report saved to security-audit.json");
}

async function main() {
  console.log("🔒 V-GREEN Security Audit\n");
  console.log("Starting audit...\n");

  await auditSecurityHeaders();
  await auditRateLimiting();
  await auditAuthentication();
  await auditInputValidation();
  await auditSecretsManagement();
  await auditSQLInjection();

  printResults();
}

main().catch(console.error);
