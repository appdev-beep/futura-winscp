// backend/middleware/role.middleware.js

/**
 * Role-Based Access Middleware
 * ---------------------------------
 * Restricts route access to users with specific roles.
 * Includes support for Admin and role hierarchy.
 */

function roleCheck(requiredRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Authentication required." });
    }

    // Normalize both requiredRoles and userRole for AM/Assistant Manager
    const normalize = (r) => {
      if (!r) return r;
      if (r === "AM" || r === "Assistant Manager") return "Assistant Manager";
      return r;
    };

    const userRole = normalize(req.user.role);
    const rolesArray = Array.isArray(requiredRoles)
      ? requiredRoles.map(normalize)
      : requiredRoles.split(",").map((r) => normalize(r.trim()));

    // Define role hierarchy (lowest → highest)
    const hierarchy = [
      "Employee",
      "Supervisor",
      "Assistant Manager",
      "Manager",
      "HR",
      "Admin",
    ];

    const rank = (r) => hierarchy.indexOf(r);

    // Allow access if user role matches or is higher (Admin included)
    const hasAccess = rolesArray.some(
      (r) => r === userRole || rank(userRole) >= rank(r)
    );

    if (!hasAccess) {
      return res.status(403).json({
        error: `Access denied. Requires role: ${rolesArray.join(" or ")}.`,
      });
    }

    next();
  };
}

/**
 * 🧱 Explicit Admin-only Access
 */
function adminOnly(req, res, next) {
  if (!req.user || req.user.role !== "Admin") {
    return res.status(403).json({
      error: "Admin privileges required to perform this action.",
    });
  }
  next();
}

module.exports = { roleCheck, adminOnly };
