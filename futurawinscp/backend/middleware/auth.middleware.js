const jwt = require("jsonwebtoken");
// User model exports the model directly (module.exports = User)
const User = require("../models/user.model");
const JWT_SECRET = process.env.JWT_SECRET || "JWT_SECRET";

// =============================================================
// 🔍 Audit Log Helper
// =============================================================
async function logAccess(req, success = true) {
  const path = req.originalUrl || req.url;
  const role = req.user?.role || "Unknown";
  const method = req.method;
  const msg = success
    ? `[ACCESS] ${role} accessed ${method} ${path}`
    : `[DENIED] ${role} tried accessing ${method} ${path}`;
  console.log(msg);
}

// =============================================================
// 🔐 Authentication Middleware
// =============================================================
async function ensureAuth(req, res, next) {
  const authHeader = req.headers["authorization"];
  if (!authHeader) {
    return res.status(401).json({ error: "Authorization header missing" });
  }

  const token = authHeader.split(" ")[1];
  if (!token) {
    return res.status(401).json({
      error: "Invalid authorization format. Use Bearer <token>",
    });
  }

  try {
    // Helpful debug: log incoming token (short) to help diagnose mismatches
    try {
      const short = token && token.length ? `${token.slice(0, 12)}...(${token.length})` : token;
      console.debug(`[AUTH] verifying token: ${short}`);
    } catch (e) {
      console.debug(`[AUTH] verifying token (unable to show): ${e.message}`);
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    if (!decoded.id) {
      return res.status(401).json({ error: "Invalid token payload" });
    }

    // Fetch full user record to include department_id and other details
    const user = await User.findByPk(decoded.id, {
      attributes: ["id", "name", "role", "department_id", "email"],
    });

    if (!user) {
      return res.status(401).json({ error: "User not found" });
    }

    req.user = {
      id: user.id,
      name: user.name,
      role: user.role,
      department_id: user.department_id,
      email: user.email,
    };

    next();
  } catch (err) {
    // Log verification errors for easier debugging in server logs
    console.error(`[AUTH] token verification error (${err.name}): ${err.message}`);
    const msg =
      err.name === "TokenExpiredError"
        ? "Session expired. Please log in again."
        : "Invalid or tampered token.";
    return res.status(403).json({ error: msg });
  }
}

// =============================================================
// 🧭 Role Authorization Middleware (Hierarchy Aware)
// =============================================================
function roleCheck(requiredRoles) {
  const roles =
    typeof requiredRoles === "string"
      ? requiredRoles.split(",").map((r) => r.trim())
      : requiredRoles;

  return async (req, res, next) => {
    if (!req.user || !req.user.role) {
      await logAccess(req, false);
      return res.status(401).json({ error: "Not authenticated" });
    }

    const normalize = (r) => {
      if (!r) return r;
      const map = {
        am: "Assistant Manager",
        "assistant manager": "Assistant Manager",
        m: "Manager",
        admin: "Admin",
        hr: "HR",
        supervisor: "Supervisor",
        employee: "Employee",
      };
      const key = String(r).trim().toLowerCase();
      return map[key] || r;
    };

    const userRole = normalize(req.user.role);

    const hierarchy = [
      "Employee",
      "Supervisor",
      "Assistant Manager",
      "Manager",
      "HR",
      "Admin",
    ];

    const rank = (r) => hierarchy.indexOf(r);

    const hasAccess = roles.some(
      (r) => r === userRole || rank(userRole) >= rank(r)
    );

    if (!hasAccess) {
      await logAccess(req, false);
      return res.status(403).json({
        error: `Access denied. Requires one of: ${roles.join(", ")}`,
      });
    }

    await logAccess(req, true);
    next();
  };
}

// =============================================================
// 🧱 Dedicated Admin-Only Middleware
// =============================================================
function adminOnly(req, res, next) {
  if (!req.user || req.user.role !== "Admin") {
    logAccess(req, false);
    return res
      .status(403)
      .json({ error: "Admin privileges required to perform this action." });
  }
  logAccess(req, true);
  next();
}

module.exports = { ensureAuth, roleCheck, adminOnly };
