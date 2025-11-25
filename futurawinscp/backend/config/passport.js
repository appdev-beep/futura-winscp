//passport.js

const passport = require("passport");
const LocalStrategy = require("passport-local").Strategy;
const bcrypt = require("bcryptjs");
const User = require("../models/user.model");

passport.use(
  new LocalStrategy(
    { usernameField: "email" }, // login expects { "email": "...", "password": "..." }
    async (email, password, done) => {
      try {
        const user = await User.findOne({ where: { email } });
        if (!user) {
          return done(null, false, { message: "User not found" });
        }

        // Support both 'password' (model-hashed) and instance method validPassword
        const stored = user.password || null;
        if (!stored && typeof user.validPassword !== 'function') {
          return done(null, false, { message: "No password set for this user" });
        }

        let isMatch = false;
        if (stored) {
          isMatch = await bcrypt.compare(password, stored);
        } else if (typeof user.validPassword === 'function') {
          isMatch = await user.validPassword(password);
        }
        if (!isMatch) {
          return done(null, false, { message: "Invalid password" });
        }

        return done(null, user);
      } catch (err) {
        return done(err);
      }
    }
  )
);

// Serialize user ID into the session
passport.serializeUser((user, done) => {
  done(null, user.id);
});

// Deserialize user by ID when session is restored
passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findByPk(id);
    done(null, user);
  } catch (err) {
    done(err);
  }
});

module.exports = passport;
